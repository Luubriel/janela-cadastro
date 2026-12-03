-- Programas configuráveis (#45), etapa 1 de 2: migração ADITIVA.
--
-- Esta migração roda ANTES do deploy do código novo e não quebra o código antigo, que ainda lê e grava
-- a coluna enum "programa" (tipo "Programa") e a tabela "limite_vagas":
--   * cria a tabela "programa" (no banco, o nome em minúsculas não colide com o tipo enum "Programa");
--   * cria as colunas "programaId" (nulas), preenche a partir do enum e liga por chave estrangeira;
--   * o enum deixa de ser obrigatório, porque o código novo grava só "programaId";
--   * um gatilho mantém as duas colunas em sincronia enquanto os dois códigos podem estar no ar.
-- A etapa 2 (20261203110000_remove_enum_programa) roda depois do deploy e remove o que é provisório.

BEGIN;

-- CreateTable
CREATE TABLE "programa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER,
    -- Só para comportamentos internos (SCFV, DECOLAGEM); a tela de programas não edita este campo.
    "codigo" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- PROVISÓRIO: ponte com o enum antigo, usada pelo gatilho abaixo. Removido na etapa 2.
    "programaLegado" "Programa",

    CONSTRAINT "programa_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "programa_nome_nao_vazio" CHECK (btrim("nome") <> '')
);

CREATE UNIQUE INDEX "programa_codigo_key" ON "programa"("codigo");
-- Nome único sem diferenciar maiúsculas ("Decolagem" = "DECOLAGEM"). O Prisma não representa índice
-- por expressão; a aplicação também confere antes de gravar, para dar uma mensagem amigável.
CREATE UNIQUE INDEX "programa_nome_minusculo_key" ON "programa"(lower("nome"));
CREATE UNIQUE INDEX "programa_programaLegado_key" ON "programa"("programaLegado");

-- Programas iniciais (decisão da ONG, visita de 27/11/2026 e ajuste de 03/12/2026).
INSERT INTO "programa" ("id", "nome", "ativo", "ordem", "codigo", "programaLegado") VALUES
  (gen_random_uuid()::text, 'SCFV', true, 1, 'SCFV', 'FAMILIAS'),
  (gen_random_uuid()::text, 'Decolagem', true, 2, 'DECOLAGEM', 'MULHERES'),
  (gen_random_uuid()::text, 'Famílias', true, 3, NULL, NULL),
  (gen_random_uuid()::text, 'Programa do Leite', true, 4, NULL, NULL),
  (gen_random_uuid()::text, '50+', false, 5, NULL, 'MAIS_50');

-- AlterTable: novas colunas (nulas nesta etapa)
ALTER TABLE "triagem" ADD COLUMN "programaId" TEXT;
ALTER TABLE "convite" ADD COLUMN "programaId" TEXT;
ALTER TABLE "inscricao" ADD COLUMN "programaId" TEXT;

-- Preenche a partir do enum: FAMILIAS -> SCFV, MULHERES -> Decolagem, MAIS_50 -> 50+.
UPDATE "triagem" t SET "programaId" = p."id" FROM "programa" p WHERE p."programaLegado" = t."programa";
UPDATE "convite" c SET "programaId" = p."id" FROM "programa" p WHERE p."programaLegado" = c."programa";
UPDATE "inscricao" i SET "programaId" = p."id" FROM "programa" p WHERE p."programaLegado" = i."programa";

-- O código novo não grava o enum: ele deixa de ser obrigatório (é removido na etapa 2).
ALTER TABLE "triagem" ALTER COLUMN "programa" DROP NOT NULL;
ALTER TABLE "convite" ALTER COLUMN "programa" DROP NOT NULL;
ALTER TABLE "inscricao" ALTER COLUMN "programa" DROP NOT NULL;

-- Índices e chaves estrangeiras (valem desde já: toda linha tem um programa válido)
CREATE UNIQUE INDEX "inscricao_pessoaId_programaId_ano_key" ON "inscricao"("pessoaId", "programaId", "ano");
CREATE INDEX "inscricao_programaId_ano_status_idx" ON "inscricao"("programaId", "ano", "status");

ALTER TABLE "triagem" ADD CONSTRAINT "triagem_programaId_fkey" FOREIGN KEY ("programaId") REFERENCES "programa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "convite" ADD CONSTRAINT "convite_programaId_fkey" FOREIGN KEY ("programaId") REFERENCES "programa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_programaId_fkey" FOREIGN KEY ("programaId") REFERENCES "programa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- PROVISÓRIO (removido na etapa 2): sincroniza enum e "programaId" enquanto o código antigo (só enum)
-- e o novo (só "programaId") podem estar no ar ao mesmo tempo, durante o deploy.
CREATE FUNCTION "programa_sincronizar_legado"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."programaId" IS NULL AND NEW."programa" IS NOT NULL THEN
      NEW."programaId" := (SELECT "id" FROM "programa" WHERE "programaLegado" = NEW."programa");
    ELSIF NEW."programa" IS NULL AND NEW."programaId" IS NOT NULL THEN
      NEW."programa" := (SELECT "programaLegado" FROM "programa" WHERE "id" = NEW."programaId");
    END IF;
  ELSE
    IF NEW."programa" IS DISTINCT FROM OLD."programa" AND NEW."programaId" IS NOT DISTINCT FROM OLD."programaId" THEN
      IF NEW."programa" IS NOT NULL THEN
        NEW."programaId" := (SELECT "id" FROM "programa" WHERE "programaLegado" = NEW."programa");
      END IF;
    ELSIF NEW."programaId" IS DISTINCT FROM OLD."programaId" AND NEW."programa" IS NOT DISTINCT FROM OLD."programa" THEN
      NEW."programa" := (SELECT "programaLegado" FROM "programa" WHERE "id" = NEW."programaId");
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "triagem_programa_legado" BEFORE INSERT OR UPDATE ON "triagem"
  FOR EACH ROW EXECUTE FUNCTION "programa_sincronizar_legado"();
CREATE TRIGGER "convite_programa_legado" BEFORE INSERT OR UPDATE ON "convite"
  FOR EACH ROW EXECUTE FUNCTION "programa_sincronizar_legado"();
CREATE TRIGGER "inscricao_programa_legado" BEFORE INSERT OR UPDATE ON "inscricao"
  FOR EACH ROW EXECUTE FUNCTION "programa_sincronizar_legado"();

COMMIT;
