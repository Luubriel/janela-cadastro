-- #40, passo aditivo 2/2: login por nome de usuário e e-mail opcional.
-- Não quebra o código antigo, que continua no ar até o deploy: ele ainda cria usuários só com e-mail,
-- e o gatilho abaixo preenche o nome de usuário. A migração de limpeza remove o gatilho e as funções.

ALTER TABLE "usuario" ALTER COLUMN "papel" SET DEFAULT 'COLABORADOR';
ALTER TABLE "usuario" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "usuario" ADD COLUMN "usuario" TEXT;

-- Nome de usuário a partir da parte do e-mail antes do @: minúsculo, sem acento, só letras, números,
-- ponto, hífen e sublinhado, de 3 a 40 caracteres. Em caso de conflito, acrescenta 2, 3, ...
CREATE FUNCTION "gerar_login_usuario"(p_email TEXT, p_id TEXT) RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE
  base TEXT;
  candidato TEXT;
  n INT := 1;
BEGIN
  base := regexp_replace(lower(unaccent(split_part(coalesce(p_email, ''), '@', 1))), '[^a-z0-9._-]', '', 'g');
  IF length(base) < 3 THEN
    base := ltrim(base || '.usuario', '.');
  END IF;
  base := left(base, 40);
  candidato := base;
  WHILE EXISTS (SELECT 1 FROM "usuario" u WHERE u."usuario" = candidato AND u."id" <> p_id) LOOP
    n := n + 1;
    candidato := left(base, 40 - length(n::text)) || n::text;
  END LOOP;
  RETURN candidato;
END;
$$;

-- Preenche os usuários existentes, do mais antigo para o mais novo (o mais antigo fica com o nome sem número).
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT "id", "email" FROM "usuario" ORDER BY "criadoEm", "id" LOOP
    UPDATE "usuario" SET "usuario" = "gerar_login_usuario"(r."email", r."id") WHERE "id" = r."id";
  END LOOP;
END;
$$;

-- Transição: o código antigo não envia "usuario"; o gatilho o gera a partir do e-mail.
CREATE FUNCTION "usuario_preencher_login"() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."usuario" IS NULL THEN
    NEW."usuario" := "gerar_login_usuario"(NEW."email", NEW."id");
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "usuario_preencher_login" BEFORE INSERT ON "usuario"
FOR EACH ROW EXECUTE FUNCTION "usuario_preencher_login"();

ALTER TABLE "usuario" ALTER COLUMN "usuario" SET NOT NULL;
CREATE UNIQUE INDEX "usuario_usuario_key" ON "usuario"("usuario");
