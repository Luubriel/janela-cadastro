import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrações usam a conexão direta (sem pooler) quando DIRECT_URL existe.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
