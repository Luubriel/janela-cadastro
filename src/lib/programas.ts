// Programas da ONG (tabela `programa`, mantida pelo Admin). Tipos e códigos internos; sem `server-only`,
// para os componentes de cliente. As consultas ao banco ficam em `programas-servidor.ts`.
import type { IdentidadeGenero } from "@/generated/prisma/enums";

/** O que os formulários e listas precisam de um programa. */
export type ProgramaOpcao = { id: string; nome: string; codigo: string | null; ativo: boolean };

/**
 * Decolagem: na ONG é aberto a mulheres e homens (#54), e a inscrição não olha gênero. Já na Gerando
 * Falcões o programa é só para mulheres: o resumo e a marcação "lançada na Gerando Falcões" existem só
 * no Decolagem e só para as participantes mulheres.
 */
export const CODIGO_DECOLAGEM = "DECOLAGEM";

export function ehDecolagem(programa: { codigo: string | null } | null | undefined): boolean {
  return programa?.codigo === CODIGO_DECOLAGEM;
}

/** Quem é lançada na GF: mulher cis ou trans. Sem resposta (ou sem consentimento do dado), não é. */
export function lancaNaGerandoFalcoes(identidadeGenero: IdentidadeGenero | null): boolean {
  return identidadeGenero === "MULHER_CIS" || identidadeGenero === "MULHER_TRANS";
}

export const AVISO_SEM_GERANDO_FALCOES = "Não é lançado na Gerando Falcões: o Decolagem da GF é só para mulheres";

/** Nome para listas e filtros: programas desativados aparecem marcados. */
export function nomeComSituacao(p: { nome: string; ativo: boolean }) {
  return p.ativo ? p.nome : `${p.nome} (desativado)`;
}
