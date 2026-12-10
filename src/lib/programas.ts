// Programas da ONG (tabela `programa`, mantida pelo Admin). Tipos e códigos internos; sem `server-only`,
// para os componentes de cliente. As consultas ao banco ficam em `programas-servidor.ts`.
import type { IdentidadeGenero } from "@/generated/prisma/enums";

/** O que os formulários e listas precisam de um programa. */
export type ProgramaOpcao = { id: string; nome: string; codigo: string | null; ativo: boolean };

/**
 * Decolagem: na ONG é aberto a mulheres e homens (#54), e a inscrição não olha gênero. Já na Gerando
 * Falcões o programa é só para mulheres: o resumo e a marcação "lançada na Gerando Falcões" existem só
 * no Decolagem, para as participantes mulheres ou sem identidade de gênero registrada (com aviso).
 */
export const CODIGO_DECOLAGEM = "DECOLAGEM";

export function ehDecolagem(programa: { codigo: string | null } | null | undefined): boolean {
  return programa?.codigo === CODIGO_DECOLAGEM;
}

/**
 * Quem pode ser lançada na GF: mulher cis ou trans. Sem o dado (não respondido ou sem consentimento) também
 * pode, e a equipe confere pelo aviso; com outra identidade registrada, não.
 */
export function podeLancarNaGerandoFalcoes(identidadeGenero: IdentidadeGenero | null): boolean {
  return identidadeGenero === null || identidadeGenero === "MULHER_CIS" || identidadeGenero === "MULHER_TRANS";
}

export const AVISO_SEM_GERANDO_FALCOES = "Não é lançado na Gerando Falcões: o Decolagem da GF é só para mulheres";
export const AVISO_GENERO_NAO_INFORMADO =
  "Identidade de gênero não informada: lance na Gerando Falcões só se a participante for mulher";

/** Nome para listas e filtros: programas desativados aparecem marcados. */
export function nomeComSituacao(p: { nome: string; ativo: boolean }) {
  return p.ativo ? p.nome : `${p.nome} (desativado)`;
}
