"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { TipoOpcao } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

export type EstadoLista = { erro?: string; sucesso?: string } | undefined;

const NomeSchema = z.string().trim().min(2, { error: "Informe o nome (mínimo 2 letras)." }).max(120);

function repetido(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}

export async function criarOpcao(_estado: EstadoLista, formData: FormData): Promise<EstadoLista> {
  const admin = await exigirUsuario(["ADMIN"]);
  const tipo = z.enum(TipoOpcao).safeParse(formData.get("tipo"));
  const nome = NomeSchema.safeParse(formData.get("nome"));
  if (!tipo.success) return { erro: "Lista inválida." };
  if (!nome.success) return { erro: nome.error.issues[0]?.message };

  const igual = await prisma.opcaoLista.findFirst({
    where: { tipo: tipo.data, nome: { equals: nome.data, mode: "insensitive" } },
    select: { id: true },
  });
  if (igual) return { erro: "Este nome já existe nesta lista." };

  try {
    const criada = await prisma.opcaoLista.create({ data: { tipo: tipo.data, nome: nome.data } });
    await registrarLog(admin.id, "CRIAR_OPCAO", "OpcaoLista", criada.id);
  } catch (e) {
    if (repetido(e)) return { erro: "Este nome já existe nesta lista." };
    throw e;
  }
  revalidatePath("/painel/listas");
  return { sucesso: "Adicionado." };
}

export async function renomearOpcao(_estado: EstadoLista, formData: FormData): Promise<EstadoLista> {
  const admin = await exigirUsuario(["ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const nome = NomeSchema.safeParse(formData.get("nome"));
  if (!nome.success) return { erro: nome.error.issues[0]?.message };

  try {
    await prisma.opcaoLista.update({ where: { id }, data: { nome: nome.data } });
  } catch (e) {
    if (repetido(e)) return { erro: "Este nome já existe nesta lista." };
    return { erro: "Opção não encontrada." };
  }
  await registrarLog(admin.id, "ALTERAR_OPCAO", "OpcaoLista", id);
  revalidatePath("/painel/listas");
  return { sucesso: "Nome atualizado." };
}

export async function alternarOpcao(_estado: EstadoLista, formData: FormData): Promise<EstadoLista> {
  const admin = await exigirUsuario(["ADMIN"]);
  const id = String(formData.get("id") ?? "");
  const opcao = await prisma.opcaoLista.findUnique({ where: { id } });
  if (!opcao) return { erro: "Opção não encontrada." };
  await prisma.opcaoLista.update({ where: { id }, data: { ativo: !opcao.ativo } });
  await registrarLog(admin.id, "ALTERAR_OPCAO", "OpcaoLista", id);
  revalidatePath("/painel/listas");
  return { sucesso: opcao.ativo ? "Desativado." : "Reativado." };
}
