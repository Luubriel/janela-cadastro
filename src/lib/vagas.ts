import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Turno } from "@/generated/prisma/enums";
import { VAGAS_POR_TURNO } from "@/lib/rotulos";

/**
 * Trava as vagas de um turno/ano até o fim da transação. Duas aprovações simultâneas para o mesmo
 * turno passam uma de cada vez, então a contagem logo abaixo nunca estoura as vagas.
 */
export async function travarVagas(tx: Prisma.TransactionClient, ano: number, turno: Turno) {
  const chave = `vagas-familias-${ano}-${turno}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${chave}))`;
}

/** Quantas vagas ainda existem no turno (sem contar a própria inscrição, se já estiver ativa nele). */
export async function vagasRestantes(
  tx: Prisma.TransactionClient,
  ano: number,
  turno: Turno,
  exceto?: string,
) {
  const ocupadas = await tx.inscricao.count({
    where: {
      programa: "FAMILIAS",
      ano,
      turno,
      status: "ATIVA",
      ...(exceto ? { id: { not: exceto } } : {}),
    },
  });
  return VAGAS_POR_TURNO - ocupadas;
}
