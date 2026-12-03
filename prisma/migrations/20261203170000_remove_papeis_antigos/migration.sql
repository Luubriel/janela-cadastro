-- #40, passo destrutivo: TECNICO e EQUIPE viram COLABORADOR e saem do enum; o gatilho da transição sai.
-- Roda DEPOIS do deploy do código que já trata os papéis antigos como colaborador e só grava ADMIN ou
-- COLABORADOR, e ANTES do deploy do código final (cujo cliente Prisma só conhece os dois valores).

UPDATE "usuario" SET "papel" = 'COLABORADOR' WHERE "papel" IN ('TECNICO', 'EQUIPE');

DROP TRIGGER IF EXISTS "usuario_preencher_login" ON "usuario";
DROP FUNCTION IF EXISTS "usuario_preencher_login"();
DROP FUNCTION IF EXISTS "gerar_login_usuario"(TEXT, TEXT);

-- PostgreSQL não remove valores de um enum: cria o tipo novo e converte a coluna.
ALTER TYPE "Papel" RENAME TO "Papel_old";
CREATE TYPE "Papel" AS ENUM ('ADMIN', 'COLABORADOR');
ALTER TABLE "usuario" ALTER COLUMN "papel" DROP DEFAULT;
ALTER TABLE "usuario" ALTER COLUMN "papel" TYPE "Papel" USING ("papel"::text::"Papel");
ALTER TABLE "usuario" ALTER COLUMN "papel" SET DEFAULT 'COLABORADOR';
DROP TYPE "Papel_old";
