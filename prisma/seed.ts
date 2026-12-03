// Cria o primeiro usuário administrador a partir das variáveis do .env.
// Uso: npm run db:seed
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { nomeUsuarioDoEmail, REGEX_NOME_USUARIO, REGRA_NOME_USUARIO } from "../src/lib/nome-usuario";
import { gerarHashSenha } from "../src/lib/senha";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const nome = process.env.ADMIN_NOME ?? "Administrador";
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
  // ADMIN_USUARIO é o login (#40); se faltar, sai da parte do e-mail antes do @.
  const usuario = process.env.ADMIN_USUARIO?.trim().toLowerCase() || (email ? nomeUsuarioDoEmail(email) : "");
  const senha = process.env.ADMIN_SENHA;

  if (!usuario || !senha) {
    throw new Error("Defina ADMIN_USUARIO (ou ADMIN_EMAIL) e ADMIN_SENHA no arquivo .env");
  }
  if (!REGEX_NOME_USUARIO.test(usuario)) {
    throw new Error(`ADMIN_USUARIO inválido. ${REGRA_NOME_USUARIO}`);
  }
  if (senha.length < 10) {
    throw new Error("ADMIN_SENHA precisa ter pelo menos 10 caracteres");
  }

  const existente = await prisma.usuario.findFirst({
    where: { OR: [{ usuario }, ...(email ? [{ email }] : [])] },
    select: { usuario: true },
  });
  if (existente) {
    console.log(`Usuário ${existente.usuario} já existe; nada foi alterado.`);
    return;
  }

  await prisma.usuario.create({
    data: { nome, usuario, email, senhaHash: await gerarHashSenha(senha), papel: "ADMIN" },
  });
  console.log(`Administrador criado. Entre com o usuário: ${usuario}`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
