// Formatação de datas e idades para exibição (fuso de São Paulo).

export const formatarData = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export const formatarDataHora = (d: Date) =>
  d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/** Data de nascimento (coluna `date`, guardada em UTC) -> idade em anos completos. */
export function idadeDe(nascimento: Date): number {
  const h = new Date();
  const a = nascimento.getUTCFullYear();
  const m = nascimento.getUTCMonth() + 1;
  const d = nascimento.getUTCDate();
  let idade = h.getFullYear() - a;
  if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) idade--;
  return idade;
}

/** Data de uma coluna `date` em UTC -> dd/mm/aaaa sem deslocar o dia. */
export const formatarDataUtc = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
