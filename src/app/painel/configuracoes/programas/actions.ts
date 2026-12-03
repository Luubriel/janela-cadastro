"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";

export type EstadoPrograma = { erro?: string; sucesso?: string } | undefined;

const NomeSchema = z
  .string({ error: "Informe o nome do programa." })
  .trim()
  .min(2, { error: "Informe o nome do programa (mínimo 2 letras)." })
  .max(80, { error: "O nome pode ter no máximo 80 caracteres." });
const Id = z.string().min(1).max(64);
const MENSAGEM_REPETIDO = "Já existe um programa com este nome.";

function repetido(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

/** Nome já usado por outro programa? (sem diferenciar maiúsculas; o banco também garante isso) */
async function nomeEmUso(nome: string, exceto?: string) {
  const igual = await prisma.programa.findFirst({
    where: { nome: { equals: nome, mode: "insensitive" }, ...(exceto ? { id: { not: exceto } } : {}) },
    select: { id: true },
  });
  return igual !== null;
}

function atualizarTelas() {
  revalidatePath("/painel/configuracoes/programas");
  revalidatePath("/painel");
  revalidatePath("/painel/triagem");
  revalidatePath("/painel/cadastros");
}

export async function criarPrograma(_e: EstadoPrograma, formData: FormData): Promise<EstadoPrograma> {
  const admin = await exigirUsuario(["ADMIN"]);
  const nome = NomeSchema.safeParse(formData.get("nome"));
  if (!nome.success) return { erro: nome.error.issues[0]?.message };
  if (await nomeEmUso(nome.data)) return { erro: MENSAGEM_REPETIDO };

  try {
    // Programa novo vai para o fim da lista.
    const { _max } = await prisma.programa.aggregate({ _max: { ordem: true } });
    const criado = await prisma.programa.create({ data: { nome: nome.data, ordem: (_max.ordem ?? 0) + 1 } });
    await registrarLog(admin.id, "CRIAR_PROGRAMA", "Programa", criado.id);
  } catch (e) {
    if (repetido(e)) return { erro: MENSAGEM_REPETIDO };
    console.error("Falha ao criar programa:", erroParaLog(e));
    return { erro: "Não foi possível criar o programa agora. Tente de novo em instantes." };
  }
  atualizarTelas();
  return { sucesso: `Programa ${nome.data} criado.` };
}

export async function renomearPrograma(_e: EstadoPrograma, formData: FormData): Promise<EstadoPrograma> {
  const admin = await exigirUsuario(["ADMIN"]);
  const id = Id.safeParse(formData.get("id"));
  const nome = NomeSchema.safeParse(formData.get("nome"));
  if (!id.success) return { erro: "Programa não encontrado." };
  if (!nome.success) return { erro: nome.error.issues[0]?.message };
  if (await nomeEmUso(nome.data, id.data)) return { erro: MENSAGEM_REPETIDO };

  try {
    await prisma.programa.update({ where: { id: id.data }, data: { nome: nome.data } });
  } catch (e) {
    if (repetido(e)) return { erro: MENSAGEM_REPETIDO };
    return { erro: "Programa não encontrado." };
  }
  await registrarLog(admin.id, "ALTERAR_PROGRAMA", "Programa", id.data);
  atualizarTelas();
  return { sucesso: "Nome atualizado." };
}

/**
 * Ativa ou desativa (nada é apagado, para manter o histórico). Desativado, o programa some das listas de
 * escolha (triagem, cadastro e nova inscrição), mas as inscrições existentes continuam iguais.
 * Programas com comportamento interno (SCFV, Decolagem) exigem confirmação explícita para desativar.
 */
export async function alternarPrograma(_e: EstadoPrograma, formData: FormData): Promise<EstadoPrograma> {
  const admin = await exigirUsuario(["ADMIN"]);
  const id = Id.safeParse(formData.get("id"));
  if (!id.success) return { erro: "Programa não encontrado." };
  const programa = await prisma.programa.findUnique({ where: { id: id.data } });
  if (!programa) return { erro: "Programa não encontrado." };

  if (programa.ativo && programa.codigo && formData.get("confirmado") !== "1") {
    return { erro: `Confirme para desativar o ${programa.nome}.` };
  }
  await prisma.programa.update({ where: { id: programa.id }, data: { ativo: !programa.ativo } });
  await registrarLog(admin.id, "ALTERAR_PROGRAMA", "Programa", programa.id);
  atualizarTelas();
  return { sucesso: programa.ativo ? "Programa desativado." : "Programa reativado." };
}
