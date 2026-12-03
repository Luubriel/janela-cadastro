-- #44: o cadastro principal é do responsável; cada criança que vai participar das atividades vira uma
-- pessoa simples ligada a ele, e a linha da composição familiar aponta para ela.
-- Migração ADITIVA: só colunas, índices e chaves novas, todas opcionais. O código antigo ignora tudo
-- isto, então ela pode ser aplicada antes do deploy do código novo. A remoção da renda por membro e a
-- limpeza de "Grupos de jovens" ficam na migração seguinte (destrutiva), aplicada depois do deploy.

-- AlterTable
ALTER TABLE "pessoa" ADD COLUMN     "motivoProcura" TEXT[],
ADD COLUMN     "motivoProcuraOutro" TEXT,
ADD COLUMN     "nis" TEXT,
ADD COLUMN     "responsavelId" TEXT,
ADD COLUMN     "turnoDesejado" "Turno";

-- AlterTable
ALTER TABLE "membro_familiar" ADD COLUMN     "criancaId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "membro_familiar_criancaId_key" ON "membro_familiar"("criancaId");

-- CreateIndex
CREATE INDEX "pessoa_responsavelId_idx" ON "pessoa"("responsavelId");

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_familiar" ADD CONSTRAINT "membro_familiar_criancaId_fkey" FOREIGN KEY ("criancaId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
