import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Programa, Turno } from "@/generated/prisma/enums";

/**
 * Trava as vagas de um programa/ano/turno até o fim da transação. Duas aprovações simultâneas (ou uma
 * aprovação e uma edição do limite) passam uma de cada vez, então a contagem nunca estoura as vagas.
 */
export async function travarVagas(tx: Prisma.TransactionClient, programa: Programa, ano: number, turno: Turno | null) {
  const chave = `vagas-${programa}-${ano}-${turno ?? "sem-turno"}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${chave}))`;
}

/** Limite cadastrado no banco; null = sem limite definido (aprovação sem trava). */
export async function limiteDeVagas(
  tx: Prisma.TransactionClient,
  programa: Programa,
  ano: number,
  turno: Turno | null,
): Promise<number | null> {
  const limite = await tx.limiteVagas.findFirst({ where: { programa, ano, turno }, select: { vagas: true } });
  return limite?.vagas ?? null;
}

/** Inscrições ATIVAS no programa/ano (e turno, quando houver), sem contar `exceto`. */
export async function vagasOcupadas(
  tx: Prisma.TransactionClient,
  programa: Programa,
  ano: number,
  turno: Turno | null,
  exceto?: string,
) {
  return tx.inscricao.count({
    where: {
      programa,
      ano,
      ...(turno ? { turno } : {}),
      status: "ATIVA",
      ...(exceto ? { id: { not: exceto } } : {}),
    },
  });
}

/**
 * Quantas vagas ainda existem (sem contar a própria inscrição, se já estiver ativa).
 * null = sem limite definido. Chame depois de `travarVagas`, na mesma transação.
 */
export async function vagasRestantes(
  tx: Prisma.TransactionClient,
  programa: Programa,
  ano: number,
  turno: Turno | null,
  exceto?: string,
): Promise<number | null> {
  const limite = await limiteDeVagas(tx, programa, ano, turno);
  if (limite === null) return null;
  return limite - (await vagasOcupadas(tx, programa, ano, turno, exceto));
}
