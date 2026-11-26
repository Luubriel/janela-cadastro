-- Limites de vagas configuráveis por programa, ano e turno (antes era a constante VAGAS_POR_TURNO = 15).
-- CreateTable
CREATE TABLE "limite_vagas" (
    "id" TEXT NOT NULL,
    "programa" "Programa" NOT NULL,
    "ano" INTEGER NOT NULL,
    "turno" "Turno",
    "vagas" INTEGER NOT NULL,
    "atualizadoPorId" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "limite_vagas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "limite_vagas_vagas_nao_negativas" CHECK ("vagas" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "limite_vagas_programa_ano_turno_key" ON "limite_vagas"("programa", "ano", "turno");

-- No PostgreSQL, NULL é sempre distinto em UNIQUE: sem este índice parcial, daria para cadastrar
-- dois limites de Mulheres/2026 (turno NULL). Ele garante um único limite por programa+ano sem turno.
CREATE UNIQUE INDEX "limite_vagas_programa_ano_sem_turno_key" ON "limite_vagas"("programa", "ano") WHERE "turno" IS NULL;

-- AddForeignKey
ALTER TABLE "limite_vagas" ADD CONSTRAINT "limite_vagas_atualizadoPorId_fkey" FOREIGN KEY ("atualizadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Mantém o comportamento atual: Famílias 2026 com 15 vagas por turno.
INSERT INTO "limite_vagas" ("id", "programa", "ano", "turno", "vagas", "atualizadoEm") VALUES
  (gen_random_uuid()::text, 'FAMILIAS', 2026, 'MANHA', 15, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'FAMILIAS', 2026, 'TARDE', 15, CURRENT_TIMESTAMP);
