-- Programas configuráveis (#45), etapa 2 de 2: migração DESTRUTIVA.
--
-- Roda só DEPOIS que o código novo (que lê e grava apenas "programaId") estiver no ar nos dois
-- ambientes. Remove o que ficou provisório na etapa 1 e o que deixou de existir com a decisão da ONG:
-- o enum "Programa" (MULHERES, FAMILIAS, MAIS_50) e os limites de vagas.
-- Se alguma linha ainda estiver sem "programaId", o SET NOT NULL falha e nada é alterado.

BEGIN;

-- Gatilhos de sincronia com o enum (só serviam durante a troca de código)
DROP TRIGGER "triagem_programa_legado" ON "triagem";
DROP TRIGGER "convite_programa_legado" ON "convite";
DROP TRIGGER "inscricao_programa_legado" ON "inscricao";
DROP FUNCTION "programa_sincronizar_legado"();

-- Programa passa a ser obrigatório
ALTER TABLE "triagem" ALTER COLUMN "programaId" SET NOT NULL;
ALTER TABLE "convite" ALTER COLUMN "programaId" SET NOT NULL;
ALTER TABLE "inscricao" ALTER COLUMN "programaId" SET NOT NULL;

-- Colunas e índices do enum antigo
DROP INDEX "inscricao_pessoaId_programa_ano_key";
DROP INDEX "inscricao_programa_ano_status_idx";
ALTER TABLE "triagem" DROP COLUMN "programa";
ALTER TABLE "convite" DROP COLUMN "programa";
ALTER TABLE "inscricao" DROP COLUMN "programa";

-- Limites de vagas: a ONG não usa limite (decisão de 27/11/2026)
DROP TABLE "limite_vagas";

-- Ponte provisória com o enum
DROP INDEX "programa_programaLegado_key";
ALTER TABLE "programa" DROP COLUMN "programaLegado";

-- DropEnum
DROP TYPE "Programa";

COMMIT;
