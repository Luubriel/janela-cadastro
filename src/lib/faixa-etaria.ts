// Datas e idades para regras de faixa etária. A faixa do SCFV fica em `programa-scfv.ts`.
// Sem `server-only`: o formulário (cliente) e o servidor usam as mesmas funções.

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

/** yyyy-mm-dd de uma coluna `date` (guardada em UTC). */
export function isoDeDataUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}
