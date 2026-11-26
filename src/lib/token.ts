import { createHash, randomBytes } from "node:crypto";

// Tokens aleatórios usados em sessões e convites.
// O valor puro vai só para o navegador/link; o banco guarda apenas o hash.
export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
