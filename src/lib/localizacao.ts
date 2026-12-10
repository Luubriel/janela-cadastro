import { normalizarTexto, soDigitos } from "@/lib/mascaras";

// A ONG atende Taboão da Serra inteira, com foco no Sítio das Madres (#46). O selo "Sítio das Madres"
// (#50) só destaca quem é de lá: não muda nenhuma regra. A lista BAIRRO_ATENDIDO (Configurações >
// Listas) não é mais usada nas telas, mas os dados continuam guardados.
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

// Ruas do mapeamento enviado pela ONG (reunião de 08/12/2026), todas "Rua", com o CEP de cada uma
// conferido no ViaCEP em 10/12/2026 (a grafia é a mesma de lá).
const RUAS_SITIO_DAS_MADRES: readonly (readonly [rua: string, cep: string])[] = [
  ["Cora Coralina", "06784-283"],
  ["Elis Regina", "06784-295"],
  ["Irmã Ana de Lourdes Franca", "06784-280"],
  ["Irmã Maria Celeste Ribeiro", "06784-270"],
  ["Irmã Olímpia da Apresentação Carvalho", "06784-290"],
  ["Irmã Paula Loebensteim", "06784-260"],
  ["Izaias Félix dos Santos", "06784-288"],
  ["Jocelina Celestina Pereira", "06784-292"],
  ["José Felix Soares da Silva", "06784-284"],
  ["Kassia Eller", "06784-282"],
  ["Luiz Carlos Prestes", "06784-262"],
  ["Marta Pereira Nogueira da Silva", "06784-287"],
  ["Myrella Aparecida Pinto Martins", "06784-286"],
  ["Neuza Dias de Souza", "06784-293"],
  ["Nossa Senhora Aparecida", "06784-285"],
  ["Olga Benário", "06784-264"],
  ["Ozias Teodoro de Souza", "06784-289"],
  ["Paulo Freire", "06784-297"],
  ["Renato Russo", "06784-278"],
  ["Vladimir Herzog", "06784-298"],
];

const BAIRRO_SITIO_DAS_MADRES = "sitio das madres";
/** Nome da rua para comparação: sem acentos, maiúsculas nem o prefixo "Rua" (ou "R."). */
const nomeDaRua = (logradouro: string) => normalizarTexto(logradouro).replace(/^(rua |r\. ?)/, "");
const RUAS = new Set(RUAS_SITIO_DAS_MADRES.map(([rua]) => nomeDaRua(rua)));
const CEPS = new Set(RUAS_SITIO_DAS_MADRES.map(([, cep]) => soDigitos(cep)));

export type Endereco = {
  cep?: string | null;
  logradouro?: string | null;
  bairro?: string | null;
  cidade?: string | null;
};

/**
 * Regra única do selo "Sítio das Madres" (#50): o CEP é de uma das ruas, OU o bairro é "Sítio das
 * Madres", OU o logradouro é uma das ruas. A triagem não tem logradouro. O nome da rua só vale em
 * Taboão da Serra (ou sem cidade): há ruas com os mesmos nomes em outros municípios.
 */
export function ehSitioDasMadres({ cep, logradouro, bairro, cidade }: Endereco) {
  if (cep && CEPS.has(soDigitos(cep))) return true;
  if (bairro && normalizarTexto(bairro) === BAIRRO_SITIO_DAS_MADRES) return true;
  if (cidade?.trim() && !ehTaboaoDaSerra(cidade)) return false;
  return Boolean(logradouro) && RUAS.has(nomeDaRua(logradouro!));
}
