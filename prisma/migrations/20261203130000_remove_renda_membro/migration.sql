-- #44: migração DESTRUTIVA, aplicada DEPOIS do deploy do código novo (que já não lê nem grava estes dados).
-- 1) Sem renda por membro da família: vale só a renda familiar total da ficha.
-- 2) "Grupos de jovens" saiu das opções de "Participa de algum grupo": o código é retirado das fichas.

-- AlterTable
ALTER TABLE "membro_familiar" DROP COLUMN "renda";

-- Limpeza de dados
UPDATE "pessoa" SET "gruposParticipa" = array_remove("gruposParticipa", 'JOVENS')
WHERE 'JOVENS' = ANY("gruposParticipa");
