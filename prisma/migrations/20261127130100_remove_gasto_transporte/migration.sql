-- O gasto com transporte deixou de ser um campo separado (as despesas mensais já o incluem).
-- Migração DESTRUTIVA: aplicar só depois que o código novo (que não lê a coluna) estiver no ar.

-- AlterTable
ALTER TABLE "pessoa" DROP COLUMN "gastoTransporte";
