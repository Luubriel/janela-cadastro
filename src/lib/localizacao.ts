import { normalizarTexto } from "@/lib/mascaras";

// A ONG atende Taboão da Serra inteira, com foco no Sítio das Madres (#46).
// TODO(#46): quando a ONG mandar o mapeamento das ruas do Sítio das Madres, as triagens dessas ruas
// ganham um selo próprio aqui (por CEP/logradouro). A lista BAIRRO_ATENDIDO (Configurações > Listas)
// não é mais usada nas telas, mas os dados continuam guardados.
const CIDADE_ATENDIDA = "taboao da serra";

export function ehTaboaoDaSerra(cidade: string | null | undefined) {
  return Boolean(cidade) && normalizarTexto(cidade!) === CIDADE_ATENDIDA;
}

/**
 * Texto de localização da triagem: "Taboão da Serra · <bairro>" quando a cidade é Taboão da Serra
 * (comparação sem acentos e sem maiúsculas) e só "<cidade>" quando é outra. Triagens antigas, sem
 * cidade, mostram o bairro informado. Sem nada: null.
 */
export function textoLocalizacao(cidade: string | null | undefined, bairro: string | null | undefined) {
  const c = cidade?.trim();
  const b = bairro?.trim();
  if (c && ehTaboaoDaSerra(c)) return b ? `Taboão da Serra · ${b}` : "Taboão da Serra";
  if (c) return c;
  return b || null;
}
