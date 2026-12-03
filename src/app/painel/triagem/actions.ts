"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { OrigemInteresse } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { mascaraCep, mascaraTelefone, soDigitos } from "@/lib/mascaras";
import { prisma } from "@/lib/prisma";

const DadosTriagemSchema = z.object({
  nome: z.string().trim().min(2, { error: "Informe o nome." }).max(120),
  telefone: z
    .string()
    .refine((v) => [10, 11].includes(soDigitos(v).length), {
      error: "Informe o telefone com DDD, ex.: (11) 91234-5678.",
    })
    .transform(mascaraTelefone),
  cep: z
    .string()
    .trim()
    .refine((v) => v === "" || soDigitos(v).length === 8, { error: "O CEP deve ter 8 dígitos." })
    .transform((v) => (v === "" ? null : mascaraCep(v))),
  bairro: z
    .string()
    .trim()
    .max(80)
    .transform((v) => (v === "" ? null : v)),
  programa: z.string({ error: "Escolha o programa." }).min(1, { error: "Escolha o programa." }).max(64),
  origem: z.enum(OrigemInteresse, { error: "Escolha a origem." }),
});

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

function lerCampos(formData: FormData, campos: string[]) {
  return Object.fromEntries(campos.map((c) => [c, String(formData.get(c) ?? "")]));
}

const CAMPOS_DADOS = ["nome", "telefone", "cep", "bairro", "programa", "origem"];

export async function criarTriagem(
  _estado: EstadoTriagem,
  formData: FormData,
): Promise<EstadoTriagem> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(formData, CAMPOS_DADOS);

  const dados = DadosTriagemSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  const { programa, ...resto } = dados.data;
  // Interessado novo só entra em programa ativo.
  const ativo = await prisma.programa.findFirst({ where: { id: programa, ativo: true }, select: { id: true } });
  if (!ativo) return { erro: "Escolha o programa.", valores };

  const criada = await prisma.triagem.create({ data: { ...resto, programaId: programa } });
  await registrarLog(usuario.id, "CRIAR_TRIAGEM", "Triagem", criada.id);
  revalidatePath("/painel/triagem");
  return { sucesso: `${criada.nome} entrou na fila de triagem.` };
}

export async function editarTriagem(
  _estado: EstadoTriagem,
  formData: FormData,
): Promise<EstadoTriagem> {
  const usuario = await exigirUsuario();
  const valores = lerCampos(formData, CAMPOS_DADOS);
  const id = String(formData.get("id") ?? "");

  const dados = DadosTriagemSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  // Na correção vale um programa ativo ou o que a triagem já tinha (mesmo que tenha sido desativado depois).
  const { programa, ...resto } = dados.data;
  const valido = await prisma.programa.findFirst({
    where: { id: programa, OR: [{ ativo: true }, { triagens: { some: { id } } }] },
    select: { id: true },
  });
  if (!valido) return { erro: "Escolha o programa.", valores };

  // Só dados de triagem ainda pendente podem ser corrigidos; a condição vai no próprio update.
  const { count } = await prisma.triagem.updateMany({
    where: { id, status: "PENDENTE" },
    data: { ...resto, programaId: programa },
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

  const triagem = await prisma.triagem.findUnique({ where: { id }, select: { id: true } });
  if (!triagem) return { erro: "Triagem não encontrada.", valores };

  // Convite já usado: a pessoa foi cadastrada, então o resultado não muda mais.
  const usado = await prisma.convite.findFirst({
    where: { triagemId: id, usadoEm: { not: null } },
    select: { id: true },
  });
  if (usado) {
    return {
      erro: "Esta pessoa já preencheu o cadastro pelo convite; o resultado da triagem não pode mais ser alterado.",
      valores,
    };
  }

  const agora = new Date();
  await prisma.$transaction([
    prisma.triagem.update({
      where: { id },
      data: { status, observacao, avaliadoPorId: usuario.id, avaliadoEm: agora },
    }),
    // Deixou de ser aprovada: o link ainda não usado perde a validade.
    ...(status !== "APROVADA"
      ? [
          prisma.convite.updateMany({
            where: { triagemId: id, usadoEm: null, expiraEm: { gt: agora } },
            data: { expiraEm: agora },
          }),
        ]
      : []),
  ]);

  await registrarLog(usuario.id, "AVALIAR_TRIAGEM", "Triagem", id);
  revalidatePath("/painel/triagem");
  return { sucesso: "Resultado registrado." };
}
