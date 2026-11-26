import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Hash de senha com scrypt (nativo do Node, sem dependências externas).
// Formato salvo no banco: scrypt$<salt em hex>$<hash em hex>
const scryptAsync = promisify(scrypt) as (
  senha: string,
  salt: Buffer,
  tamanho: number,
) => Promise<Buffer>;

const TAMANHO_CHAVE = 64;

export async function gerarHashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(senha, salt, TAMANHO_CHAVE);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verificarSenha(senha: string, salvo: string): Promise<boolean> {
  const [algoritmo, saltHex, hashHex] = salvo.split("$");
  if (algoritmo !== "scrypt" || !saltHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const calculado = await scryptAsync(senha, Buffer.from(saltHex, "hex"), esperado.length);
  return timingSafeEqual(esperado, calculado);
}
