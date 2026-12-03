import "server-only";
import { prisma } from "@/lib/prisma";
import type { ProgramaOpcao } from "@/lib/programas";

const SELECAO = { id: true, nome: true, codigo: true, ativo: true } as const;
const ORDEM = [{ ordem: { sort: "asc", nulls: "last" } }, { nome: "asc" }] as const;

/** Programas na ordem de exibição. `somenteAtivos`: para escolher programa (triagem, cadastro, inscrição). */
export async function listarProgramas({ somenteAtivos = false } = {}): Promise<ProgramaOpcao[]> {
  return prisma.programa.findMany({
    where: somenteAtivos ? { ativo: true } : undefined,
    select: SELECAO,
    orderBy: [...ORDEM],
  });
}

/** Programa ativo pelo id (para validar o que veio do formulário); null se não existir ou estiver desativado. */
export async function programaAtivo(id: unknown): Promise<ProgramaOpcao | null> {
  if (typeof id !== "string" || id.length === 0 || id.length > 64) return null;
  const p = await prisma.programa.findUnique({ where: { id }, select: SELECAO });
  return p?.ativo ? p : null;
}
