import "server-only";
import { prisma } from "@/lib/prisma";

/** Ação gravada no log quando o CPF informado no convite já pertencia a outro cadastro (S-10). */
export const ACAO_CPF_EM_CONFLITO = "CPF_EM_CONFLITO";

export type PossivelDuplicado = { id: string; nomeCompleto: string; criadoEm: Date };

/**
 * Outras pessoas com o mesmo nome (sem acentos, sem maiúsculas, espaços repetidos ignorados) e a mesma
 * data de nascimento. Só informa; nunca bloqueia (auditoria S-05: o CPF é opcional, então é a única pista).
 * Cadastros anonimizados ficam de fora. O nome vai sempre como parâmetro da consulta.
 */
export async function buscarPossiveisDuplicados(pessoaId: string): Promise<PossivelDuplicado[]> {
  return prisma.$queryRaw<PossivelDuplicado[]>`
    SELECT o.id, o."nomeCompleto", o."criadoEm"
    FROM pessoa p
    JOIN pessoa o
      ON o.id <> p.id
     AND o."anonimizadaEm" IS NULL
     AND o."dataNascimento" = p."dataNascimento"
     AND btrim(regexp_replace(unaccent(lower(o."nomeCompleto")), '\s+', ' ', 'g'))
       = btrim(regexp_replace(unaccent(lower(p."nomeCompleto")), '\s+', ' ', 'g'))
    WHERE p.id = ${pessoaId} AND p."anonimizadaEm" IS NULL
    ORDER BY o."criadoEm"
    LIMIT 5`;
}

/** O envio pelo convite trouxe um CPF que já era de outro cadastro (e por isso foi descartado)? */
export async function cpfFoiEmConflito(pessoaId: string): Promise<boolean> {
  const n = await prisma.logAuditoria.count({
    where: { acao: ACAO_CPF_EM_CONFLITO, entidade: "Pessoa", entidadeId: pessoaId },
  });
  return n > 0;
}
