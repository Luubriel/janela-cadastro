-- #40, passo aditivo 1/2: novo papel COLABORADOR (TECNICO e EQUIPE continuam até a migração de limpeza).
-- Fica sozinho nesta migração porque um valor novo de enum só pode ser usado depois do COMMIT.
ALTER TYPE "Papel" ADD VALUE IF NOT EXISTS 'COLABORADOR';
