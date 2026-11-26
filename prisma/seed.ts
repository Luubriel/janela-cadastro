// Cria o primeiro usuário administrador a partir das variáveis do .env.
// Uso: npm run db:seed
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { gerarHashSenha } from "../src/lib/senha";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const nome = process.env.ADMIN_NOME ?? "Administrador";
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const senha = process.env.ADMIN_SENHA;

  if (!email || !senha) {
    throw new Error("Defina ADMIN_EMAIL e ADMIN_SENHA no arquivo .env");
  }
  if (senha.length < 10) {
    throw new Error("ADMIN_SENHA precisa ter pelo menos 10 caracteres");
  }

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    console.log(`Usuário ${email} já existe; nada foi alterado.`);
    return;
  }

  await prisma.usuario.create({
    data: { nome, email, senhaHash: await gerarHashSenha(senha), papel: "ADMIN" },
  });
  console.log(`Administrador ${email} criado.`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
