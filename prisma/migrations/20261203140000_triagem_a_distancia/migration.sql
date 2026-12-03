-- #46: triagem a distância, sem programa e com localização. Migração ADITIVA: o código anterior continua
-- funcionando sobre este banco (as colunas novas são opcionais ou têm padrão, e programaId só deixa de
-- ser obrigatório). A remoção de programaId de triagem e convite fica para uma migração separada.

-- Origens novas. ADD VALUE roda dentro de transação a partir do PostgreSQL 12 (o Neon usa 16+); o valor
-- novo só não pode ser usado na mesma transação, e esta migração não o usa.
ALTER TYPE "OrigemInteresse" ADD VALUE IF NOT EXISTS 'REDE_SOCIAL' AFTER 'SITE';
ALTER TYPE "OrigemInteresse" ADD VALUE IF NOT EXISTS 'PLACA' AFTER 'REDE_SOCIAL';

-- Triagem: localização, motivo, origem pelo site e o cadastro gerado (no máximo um por triagem).
ALTER TABLE "triagem" ADD COLUMN "cidade" TEXT,
ADD COLUMN "motivo" TEXT,
ADD COLUMN "enviadaPeloSite" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "pessoaId" TEXT,
ALTER COLUMN "programaId" DROP NOT NULL;

ALTER TABLE "convite" ALTER COLUMN "programaId" DROP NOT NULL;

-- Relações opcionais: o Prisma usa ON DELETE SET NULL.
ALTER TABLE "triagem" DROP CONSTRAINT "triagem_programaId_fkey";
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_programaId_fkey" FOREIGN KEY ("programaId") REFERENCES "programa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "convite" DROP CONSTRAINT "convite_programaId_fkey";
ALTER TABLE "convite" ADD CONSTRAINT "convite_programaId_fkey" FOREIGN KEY ("programaId") REFERENCES "programa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "triagem_pessoaId_key" ON "triagem"("pessoaId");
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Triagens que já viraram cadastro pelo convite: liga a pessoa à triagem (o convite usado mais recente).
UPDATE "triagem" t
SET "pessoaId" = c."pessoaId"
FROM (
  SELECT DISTINCT ON ("triagemId") "triagemId", "pessoaId"
  FROM "convite"
  WHERE "triagemId" IS NOT NULL AND "pessoaId" IS NOT NULL AND "usadoEm" IS NOT NULL
  ORDER BY "triagemId", "usadoEm" DESC
) c
WHERE t."id" = c."triagemId"
  AND t."pessoaId" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "triagem" o WHERE o."pessoaId" = c."pessoaId");

-- Limite de envios do formulário público, por hash do IP.
CREATE TABLE "envio_triagem_publica" (
    "id" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "envio_triagem_publica_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "envio_triagem_publica_ipHash_criadoEm_idx" ON "envio_triagem_publica"("ipHash", "criadoEm");
CREATE INDEX "envio_triagem_publica_criadoEm_idx" ON "envio_triagem_publica"("criadoEm");
