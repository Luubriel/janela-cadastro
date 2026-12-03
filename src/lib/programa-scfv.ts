// Exceção fixa do SCFV (Serviço de Convivência e Fortalecimento de Vínculos). Os programas são abertos
// (o Admin cria quantos quiser, só com nome e ativo) e não têm regras por programa; o SCFV é a única
// exceção, porque a unidade começou com ele (decisão da ONG, 27/11 e 03/12/2026, issue #45).
//
// Tudo o que for regra do SCFV fica neste módulo. Hoje:
//   * turno na ONG (manhã ou tarde), escolhido na aprovação;
//   * aviso (só aviso, não bloqueia) se a idade estiver fora de 6 anos a 11 anos e 11 meses.
// TODO(#44): a obrigatoriedade de ter ao menos uma criança na composição familiar entra aqui.
//
// O SCFV é identificado pelo `codigo` (o nome pode ser trocado pelo Admin). Sem `server-only`: o
// formulário (cliente) e o servidor usam as mesmas funções.
import { hojeSaoPaulo, idadeNaData } from "@/lib/faixa-etaria";

export const CODIGO_SCFV = "SCFV";

/** Aceita qualquer objeto com `codigo` (programa do banco, opção de formulário etc.). */
export function ehScfv(programa: { codigo: string | null } | null | undefined): boolean {
  return programa?.codigo === CODIGO_SCFV;
}

/** O SCFV usa turno na ONG (manhã ou tarde); os demais programas não. */
export const usaTurno = ehScfv;

export const IDADE_MINIMA_SCFV = 6;
export const IDADE_MAXIMA_SCFV = 11; // até 11 anos e 11 meses = ainda 11 anos completos
export const TEXTO_FAIXA_SCFV = "6 anos a 11 anos e 11 meses";

/** True se a idade na data de referência está fora da faixa do SCFV. Data inválida: false (outra validação cuida). */
export function foraDaFaixaScfv(nascimento: string, referencia: string = hojeSaoPaulo()): boolean {
  const idade = idadeNaData(nascimento, referencia);
  if (idade === null) return false;
  return idade < IDADE_MINIMA_SCFV || idade > IDADE_MAXIMA_SCFV;
}

export function mensagemForaDaFaixaScfv(idade: number | null): string {
  return `Idade fora da faixa do SCFV (${TEXTO_FAIXA_SCFV})${idade !== null ? `: ${idade} ${idade === 1 ? "ano" : "anos"}` : ""}.`;
}
