-- #46 (parte destrutiva): a triagem e o convite não têm mais programa. Aplicar SÓ depois que o código
-- novo (que não lê nem grava essas colunas) estiver publicado. Apaga o programa de interesse das
-- triagens e convites antigos, sem volta (informação que a ONG decidiu não usar).
ALTER TABLE "triagem" DROP CONSTRAINT "triagem_programaId_fkey";
ALTER TABLE "triagem" DROP COLUMN "programaId";

ALTER TABLE "convite" DROP CONSTRAINT "convite_programaId_fkey";
ALTER TABLE "convite" DROP COLUMN "programaId";
