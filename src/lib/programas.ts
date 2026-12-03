// Programas da ONG (tabela `programa`, mantida pelo Admin). Tipos e códigos internos; sem `server-only`,
// para os componentes de cliente. As consultas ao banco ficam em `programas-servidor.ts`.

/** O que os formulários e listas precisam de um programa. */
export type ProgramaOpcao = { id: string; nome: string; codigo: string | null; ativo: boolean };

/**
 * Decolagem (mulheres): a parceria com a Gerando Falcões é das participantes deste programa, então o
 * resumo e a marcação "lançada na Gerando Falcões" aparecem só nele. Não é regra de validação.
 */
export const CODIGO_DECOLAGEM = "DECOLAGEM";

export function ehDecolagem(programa: { codigo: string | null } | null | undefined): boolean {
  return programa?.codigo === CODIGO_DECOLAGEM;
}

/** Nome para listas e filtros: programas desativados aparecem marcados. */
export function nomeComSituacao(p: { nome: string; ativo: boolean }) {
  return p.ativo ? p.nome : `${p.nome} (desativado)`;
}
