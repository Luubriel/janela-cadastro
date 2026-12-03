"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario, podeVerObservacoes } from "@/lib/dal";
import { MAX_OBSERVACAO } from "@/lib/observacoes";
import { prisma } from "@/lib/prisma";
import type { EstadoAcao } from "./actions";


const ObservacaoSchema = z.object({
  pessoaId: z.string().min(1).max(64),
  texto: z
    .string()
    .trim()
    .min(1, { error: "Escreva a observação." })
    .max(MAX_OBSERVACAO, { error: `A observação pode ter no máximo ${MAX_OBSERVACAO} caracteres.` }),
});

/** Registra uma observação técnica. Qualquer usuário logado e ativo (#40); a checagem é refeita aqui, no servidor. */
export async function criarObservacao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  if (!podeVerObservacoes(usuario)) return { erro: "Você não tem permissão para registrar observações técnicas." };

  const r = ObservacaoSchema.safeParse({ pessoaId: formData.get("pessoaId"), texto: formData.get("texto") });
  if (!r.success) return { erro: r.error.issues[0].message };

  const pessoa = await prisma.pessoa.findUnique({ where: { id: r.data.pessoaId }, select: { id: true, anonimizadaEm: true } });
  if (!pessoa) return { erro: "Cadastro não encontrado." };
  if (pessoa.anonimizadaEm) return { erro: "Este cadastro foi anonimizado." };

  const obs = await prisma.observacaoTecnica.create({
    data: { pessoaId: pessoa.id, texto: r.data.texto, autorId: usuario.id },
    select: { id: true },
  });
  await registrarLog(usuario.id, "CRIAR_OBSERVACAO", "ObservacaoTecnica", obs.id);
  revalidatePath(`/painel/cadastros/${pessoa.id}`);
  return { sucesso: "Observação registrada." };
}
