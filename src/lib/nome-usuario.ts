// Nome de usuário do login (#40). Sem "server-only": o formulário de novo usuário também usa
// `sugerirNomeUsuario` no navegador. A migração 20261203160100_usuario_login segue as mesmas regras.

/** Minúsculo, 3 a 40 caracteres: letras sem acento, números, ponto, hífen e sublinhado. */
export const REGEX_NOME_USUARIO = /^[a-z0-9._-]{3,40}$/;

export const REGRA_NOME_USUARIO =
  "De 3 a 40 caracteres, só letras minúsculas sem acento, números, ponto, hífen e sublinhado (ex.: elisangela.silva).";

/** Tira acentos e espaços das pontas e passa para minúsculas. Não remove outros caracteres. */
export function normalizarIdentificador(valor: string) {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

/** Sugestão a partir do nome completo: "Elisângela da Silva" → "elisangela.silva". */
export function sugerirNomeUsuario(nome: string) {
  const partes = normalizarIdentificador(nome)
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);
  if (partes.length === 0) return "";
  const nomeUsuario = partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : partes[0];
  return nomeUsuario.slice(0, 40);
}

/** Nome de usuário a partir da parte do e-mail antes do @ (mesma regra da migração, sem o sufixo de conflito). */
export function nomeUsuarioDoEmail(email: string) {
  let base = normalizarIdentificador(email.split("@")[0] ?? "").replace(/[^a-z0-9._-]/g, "");
  if (base.length < 3) base = `${base}.usuario`.replace(/^\.+/, "");
  return base.slice(0, 40);
}
