import "server-only";
import { prisma } from "@/lib/prisma";
import { soDigitos } from "@/lib/mascaras";

/** Cookie curto com o termo da busca (nome ou CPF): assim o termo não vai para a URL (auditoria S-13). */
export const COOKIE_BUSCA = "jpf_busca";

/**
 * Ids das pessoas cujo nome (completo ou social) contém o termo, sem diferenciar acentos nem
 * maiúsculas, ou cujo CPF contém os dígitos informados (com ou sem pontuação).
 * Cadastros anonimizados ficam de fora (o nome deles é só "Cadastro anonimizado").
 * O termo vai sempre como parâmetro da consulta (nunca concatenado no SQL).
 */
export async function buscarIdsPorTermo(termo: string): Promise<string[]> {
  const t = termo.trim().slice(0, 100);
  if (!t) return [];
  const digitos = soDigitos(t);
  // Só busca por CPF quando o termo parece um CPF (somente dígitos e pontuação), para "Maria 2" não casar CPFs.
  const buscaCpf = digitos.length >= 3 && /^[\d.\-\s]+$/.test(t) ? digitos : "";

  const linhas = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM pessoa
    WHERE "anonimizadaEm" IS NULL AND (
          position(unaccent(lower(${t})) in unaccent(lower("nomeCompleto"))) > 0
       OR position(unaccent(lower(${t})) in unaccent(lower(coalesce("nomeSocial", '')))) > 0
       OR (${buscaCpf} <> '' AND position(${buscaCpf} in regexp_replace(coalesce(cpf, ''), '\\D', '', 'g')) > 0))
    LIMIT 2000`;
  return linhas.map((l) => l.id);
}
