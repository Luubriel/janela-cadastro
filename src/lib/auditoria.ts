import "server-only";
import { prisma } from "@/lib/prisma";

export async function registrarLog(
  usuarioId: string | null,
  acao: string,
  entidade?: string,
  entidadeId?: string,
) {
  await prisma.logAuditoria.create({
    data: { usuarioId, acao, entidade, entidadeId },
  });
}
