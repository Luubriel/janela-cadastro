"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { Programa, Turno } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA } from "@/lib/rotulos";
import { travarVagas, vagasOcupadas } from "@/lib/vagas";

export type EstadoLimite = { erro?: string; sucesso?: string } | undefined;

const Schema = z.object({
  programa: z.enum(Programa, { error: "Escolha o programa." }),
  ano: z.coerce.number().int().min(2020, { error: "Ano inválido." }).max(2100, { error: "Ano inválido." }),
  turno: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(Turno).optional()),
  vagas: z.coerce
    .number({ error: "Informe o número de vagas." })
    .int({ error: "Informe um número inteiro de vagas." })
    .min(0, { error: "O número de vagas não pode ser negativo." })
    .max(9999, { error: "Número de vagas grande demais." }),
});

/** Cria ou altera o limite de um programa/ano/turno. Nunca aceita valor abaixo das vagas ativas já ocupadas. */
export async function salvarLimite(_e: EstadoLimite, formData: FormData): Promise<EstadoLimite> {
  const admin = await exigirUsuario(["ADMIN"]);
  const r = Schema.safeParse({
    programa: formData.get("programa"),
    ano: formData.get("ano"),
    turno: formData.get("turno"),
    vagas: formData.get("vagas"),
  });
  if (!r.success) return { erro: r.error.issues[0].message };
  const { programa, ano, vagas } = r.data;
  const turno = r.data.turno ?? null;

  if (programa === "FAMILIAS" && !turno) return { erro: "Em Famílias o limite é por turno: escolha manhã ou tarde." };
  if (programa !== "FAMILIAS" && turno) {
    return { erro: `${ROTULO_PROGRAMA[programa]} não tem turno: o limite vale para o programa inteiro.` };
  }

  try {
    const res = await prisma.$transaction(async (tx) => {
      // Mesma trava das aprovações: ninguém ocupa uma vaga enquanto o limite é conferido.
      await travarVagas(tx, programa, ano, turno);
      const ocupadas = await vagasOcupadas(tx, programa, ano, turno);
      if (vagas < ocupadas) {
        return {
          erro: `Já há ${ocupadas} ${ocupadas === 1 ? "vaga ativa ocupada" : "vagas ativas ocupadas"}. O limite não pode ser menor que isso; desligue inscrições antes, se for o caso.`,
        };
      }
      const atual = await tx.limiteVagas.findFirst({ where: { programa, ano, turno }, select: { id: true } });
      const salvo = atual
        ? await tx.limiteVagas.update({ where: { id: atual.id }, data: { vagas, atualizadoPorId: admin.id } })
        : await tx.limiteVagas.create({ data: { programa, ano, turno, vagas, atualizadoPorId: admin.id } });
      return { id: salvo.id };
    });
    if ("erro" in res) return { erro: res.erro };
    await registrarLog(admin.id, "ALTERAR_LIMITE_VAGAS", "LimiteVagas", res.id);
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { erro: "Já existe um limite para esta combinação. Edite o que está na lista." };
    }
    console.error("Falha ao salvar limite de vagas:", erroParaLog(e));
    return { erro: "Não foi possível salvar agora. Tente de novo em instantes." };
  }
  revalidatePath("/painel/configuracoes/vagas");
  revalidatePath("/painel");
  revalidatePath("/painel/cadastros/[id]", "page");
  return { sucesso: "Limite salvo." };
}

/** Copia os limites de um ano para outro (só os que ainda não existem no ano de destino). */
export async function copiarLimites(_e: EstadoLimite, formData: FormData): Promise<EstadoLimite> {
  const admin = await exigirUsuario(["ADMIN"]);
  const r = z
    .object({ origem: z.coerce.number().int().min(2020).max(2100), destino: z.coerce.number().int().min(2020).max(2100) })
    .safeParse({ origem: formData.get("origem"), destino: formData.get("destino") });
  if (!r.success || r.data.origem === r.data.destino) return { erro: "Anos inválidos." };
  const { origem, destino } = r.data;

  try {
    const criados = await prisma.$transaction(async (tx) => {
      const [de, existentes] = await Promise.all([
        tx.limiteVagas.findMany({ where: { ano: origem } }),
        tx.limiteVagas.findMany({ where: { ano: destino } }),
      ]);
      const novos = de.filter((l) => !existentes.some((e) => e.programa === l.programa && e.turno === l.turno));
      const ids: string[] = [];
      for (const l of novos) {
        // Nunca copia um limite abaixo das vagas ativas que o ano de destino já tem.
        await travarVagas(tx, l.programa, destino, l.turno);
        const ocupadas = await vagasOcupadas(tx, l.programa, destino, l.turno);
        const c = await tx.limiteVagas.create({
          data: { programa: l.programa, ano: destino, turno: l.turno, vagas: Math.max(l.vagas, ocupadas), atualizadoPorId: admin.id },
        });
        ids.push(c.id);
      }
      return ids;
    });
    for (const id of criados) await registrarLog(admin.id, "ALTERAR_LIMITE_VAGAS", "LimiteVagas", id);
    revalidatePath("/painel/configuracoes/vagas");
    revalidatePath("/painel");
    return { sucesso: criados.length ? `${criados.length} limite(s) copiado(s) de ${origem}.` : "Nada a copiar: o ano já tem esses limites." };
  } catch (e) {
    console.error("Falha ao copiar limites de vagas:", erroParaLog(e));
    return { erro: "Não foi possível copiar agora. Tente de novo em instantes." };
  }
}
