"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { CAMPOS_TRIAGEM, DadosTriagemSchema, lerCampos } from "@/lib/triagem";

const ResultadoSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["APROVADA", "FORA_DA_AREA", "LISTA_ESPERA", "RECUSADA"], {
    error: "Escolha o resultado.",
  }),
  observacao: z
    .string()
    .trim()
    .max(1000, { error: "A observação pode ter no máximo 1000 caracteres." })
    .transform((v) => (v === "" ? null : v)),
});

export type EstadoTriagem =
  | {
      erro?: string;
      sucesso?: string;
      valores?: Record<string, string>;
    }
  | undefined;

// Sem programa (#46): o colaborador inscreve a família nos programas depois, na ficha.
export async function criarTriagem(
  _estado: EstadoTriagem,
  formData: FormData,
): Promise<EstadoTriagem> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(formData, CAMPOS_TRIAGEM);

  const dados = DadosTriagemSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  const criada = await prisma.triagem.create({ data: dados.data });
  await registrarLog(usuario.id, "CRIAR_TRIAGEM", "Triagem", criada.id);
  revalidatePath("/painel/triagem");
  return { sucesso: `${criada.nome} entrou na fila de triagem.` };
}

export async function editarTriagem(
  _estado: EstadoTriagem,
  formData: FormData,
): Promise<EstadoTriagem> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(formData, CAMPOS_TRIAGEM);
  const id = String(formData.get("id") ?? "");

  const dados = DadosTriagemSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  // Só dados de triagem ainda pendente podem ser corrigidos; a condição vai no próprio update.
  const { count } = await prisma.triagem.updateMany({
    where: { id, status: "PENDENTE" },
    data: dados.data,
  });
  if (count === 0) {
    return { erro: "Só é possível corrigir os dados de uma triagem pendente.", valores };
  }

  await registrarLog(usuario.id, "EDITAR_TRIAGEM", "Triagem", id);
  revalidatePath("/painel/triagem");
  return { sucesso: "Dados atualizados." };
}

export async function avaliarTriagem(
  _estado: EstadoTriagem,
  formData: FormData,
): Promise<EstadoTriagem> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(formData, ["id", "status", "observacao"]);

  const dados = ResultadoSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  const { id, status, observacao } = dados.data;

  const triagem = await prisma.triagem.findUnique({ where: { id }, select: { id: true, pessoaId: true } });
  if (!triagem) return { erro: "Triagem não encontrada.", valores };

  // Já virou cadastro (modo entrevista ou convite): o resultado não muda mais.
  const usado = await prisma.convite.findFirst({
    where: { triagemId: id, usadoEm: { not: null } },
    select: { id: true },
  });
  if (triagem.pessoaId || usado) {
    return {
      erro: "O cadastro desta pessoa já foi feito; o resultado da triagem não pode mais ser alterado.",
      valores,
    };
  }

  const agora = new Date();
  const { count } = await prisma.$transaction(async (tx) => {
    // A condição pessoaId = null vai no próprio update: um cadastro concluído nesse meio tempo vence.
    const r = await tx.triagem.updateMany({
      where: { id, pessoaId: null },
      data: { status, observacao, avaliadoPorId: usuario.id, avaliadoEm: agora },
    });
    // Deixou de ser aprovada: o link ainda não usado perde a validade.
    if (r.count > 0 && status !== "APROVADA") {
      await tx.convite.updateMany({
        where: { triagemId: id, usadoEm: null, expiraEm: { gt: agora } },
        data: { expiraEm: agora },
      });
    }
    return r;
  });
  if (count === 0) {
    return { erro: "O cadastro desta pessoa já foi feito; o resultado da triagem não pode mais ser alterado.", valores };
  }

  await registrarLog(usuario.id, "AVALIAR_TRIAGEM", "Triagem", id);
  revalidatePath("/painel/triagem");
  return { sucesso: "Resultado registrado." };
}
