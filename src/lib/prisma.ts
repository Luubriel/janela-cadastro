import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Reaproveita a mesma conexão entre recarregamentos do `next dev`. Depois de um `prisma generate` (schema
// novo), a classe muda e o cliente antigo é descartado, para o servidor de desenvolvimento não usar o modelo velho.
const globalParaPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaClasse?: typeof PrismaClient };

function criarCliente() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma =
  globalParaPrisma.prisma && globalParaPrisma.prismaClasse === PrismaClient ? globalParaPrisma.prisma : criarCliente();

if (process.env.NODE_ENV !== "production") {
  globalParaPrisma.prisma = prisma;
  globalParaPrisma.prismaClasse = PrismaClient;
}
