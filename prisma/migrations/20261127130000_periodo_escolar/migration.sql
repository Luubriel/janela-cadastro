-- Período em que a criança estuda (programa Famílias). Migração ADITIVA: o código antigo ignora a coluna,
-- então ela pode ser aplicada antes do deploy do código novo.

-- CreateEnum
CREATE TYPE "PeriodoEscolar" AS ENUM ('MANHA', 'TARDE', 'INTEGRAL', 'NAO_ESTUDA');

-- AlterTable
ALTER TABLE "pessoa" ADD COLUMN "periodoEscolar" "PeriodoEscolar";
