-- #53: inscrição em um passo. Não existe mais o status "Pré-inscrita": inscrever já cria ativa.
-- Segura para dados reais: converte as linhas ANTES de trocar o tipo e roda numa transação só
-- (se algo falhar, nada muda). Nenhuma inscrição é apagada.
--
-- As convertidas ficam sem "aprovadoPorId"/"aprovadoEm" (ninguém as aprovou) e, no SCFV, sem turno: o
-- turno nunca é escolhido sozinho; a ficha da criança avisa e pede para a equipe definir.
BEGIN;

UPDATE "inscricao" SET "status" = 'ATIVA' WHERE "status" = 'PRE_INSCRITA';

-- O Postgres não remove um valor de enum: recria o tipo sem ele.
CREATE TYPE "StatusInscricao_new" AS ENUM ('ATIVA', 'LISTA_ESPERA', 'DESLIGADA');
ALTER TABLE "inscricao" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "inscricao" ALTER COLUMN "status" TYPE "StatusInscricao_new" USING ("status"::text::"StatusInscricao_new");
ALTER TYPE "StatusInscricao" RENAME TO "StatusInscricao_old";
ALTER TYPE "StatusInscricao_new" RENAME TO "StatusInscricao";
DROP TYPE "StatusInscricao_old";
ALTER TABLE "inscricao" ALTER COLUMN "status" SET DEFAULT 'ATIVA';

COMMIT;
