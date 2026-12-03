// Máscaras de entrada (usadas no navegador e na gravação no servidor).

export function soDigitos(valor: string) {
  return valor.replace(/\D/g, "");
}

/** (11) 9XXXX-XXXX ou (11) XXXX-XXXX */
export function mascaraTelefone(valor: string) {
  const d = soDigitos(valor).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** 00000-000 */
export function mascaraCep(valor: string) {
  const d = soDigitos(valor).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** 000.000.000-00 */
export function mascaraCpf(valor: string) {
  const d = soDigitos(valor).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** NIS (PIS/PASEP/NIT): 000.00000.00-0 */
export function mascaraNis(valor: string) {
  const d = soDigitos(valor).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 8) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 10) return `${d.slice(0, 3)}.${d.slice(3, 8)}.${d.slice(8)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 8)}.${d.slice(8, 10)}-${d.slice(10)}`;
}

/** Para comparar textos sem acentos, sem maiúsculas e sem espaços sobrando. */
export function normalizarTexto(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** No máximo 10 dígitos (99.999.999,99), o limite da coluna Decimal(10, 2). */
const MAX_DIGITOS_MOEDA = 10;

/** Dígitos em centavos ("250000") -> "2.500,00". Vazio continua vazio. */
export function centavosParaMoeda(digitos: string) {
  const d = soDigitos(digitos).replace(/^0+/, "").slice(0, MAX_DIGITOS_MOEDA);
  if (d === "") return "";
  const p = d.padStart(3, "0");
  const inteiros = p.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${inteiros},${p.slice(-2)}`;
}

/**
 * Um valor completo em reais ("1.500,00", "1500,00", "R$ 1.500,00", "1500", "1500.5") -> "1.500,00".
 * Sem vírgula, o número é lido como reais inteiros ("1500" -> "1.500,00"), como em `parseMoeda`.
 * Retorna "" se vazio e null se não for um valor em reais.
 */
export function reaisParaMoeda(texto: string) {
  let v = texto.replace(/R\$|\s/g, "");
  if (v === "") return "";
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(v);
  if (!m) return null;
  const centavos = `${m[1]}${(m[2] ?? "").padEnd(2, "0")}`;
  return centavosParaMoeda(centavos) || "0,00";
}
