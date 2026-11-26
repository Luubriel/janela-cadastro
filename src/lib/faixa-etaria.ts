// Faixa etária do programa Famílias: crianças de 6 anos a 11 anos e 11 meses (auditoria S-06).
// Sem `server-only`: o formulário (cliente) usa a mesma regra para avisar, e o servidor para bloquear.
//
// TODO(#1): se a ONG quiser que o técnico registre uma exceção justificada (criança fora da faixa),
// a aprovação em `ativarInscricao` deve aceitar essa justificativa. Depende da resposta da ONG.

export const IDADE_MINIMA_FAMILIAS = 6;
export const IDADE_MAXIMA_FAMILIAS = 11; // até 11 anos e 11 meses = ainda 11 anos completos

export const TEXTO_FAIXA_FAMILIAS = "6 anos a 11 anos e 11 meses";

/** Data de hoje no fuso de São Paulo, como yyyy-mm-dd (o servidor da Vercel roda em UTC). */
export function hojeSaoPaulo(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/** Idade em anos completos de `nascimento` (yyyy-mm-dd) na data `referencia` (yyyy-mm-dd); null se não for data. */
export function idadeNaData(nascimento: string, referencia: string): number | null {
  const n = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nascimento);
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referencia);
  if (!n || !r) return null;
  const [na, nm, nd] = [Number(n[1]), Number(n[2]), Number(n[3])];
  const [ra, rm, rd] = [Number(r[1]), Number(r[2]), Number(r[3])];
  let idade = ra - na;
  if (rm < nm || (rm === nm && rd < nd)) idade--;
  return idade;
}

/** True se a idade na data de referência está fora da faixa do Famílias. Data inválida: false (outra validação cuida). */
export function foraDaFaixaFamilias(nascimento: string, referencia: string = hojeSaoPaulo()): boolean {
  const idade = idadeNaData(nascimento, referencia);
  if (idade === null) return false;
  return idade < IDADE_MINIMA_FAMILIAS || idade > IDADE_MAXIMA_FAMILIAS;
}

/** yyyy-mm-dd de uma coluna `date` (guardada em UTC). */
export function isoDeDataUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function mensagemForaDaFaixa(idade: number | null): string {
  return `Idade fora da faixa do programa Famílias (${TEXTO_FAIXA_FAMILIAS})${idade !== null ? `: ${idade} ${idade === 1 ? "ano" : "anos"}` : ""}.`;
}
