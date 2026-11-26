import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { gerarToken, hashToken } from "@/lib/token";

export const COOKIE_SESSAO = "jpf_sessao";
// Sessão curta: os computadores da ONG podem ser compartilhados.
const DURACAO_MS = 8 * 60 * 60 * 1000;

export async function criarSessao(usuarioId: string) {
  const token = gerarToken();
  const expiraEm = new Date(Date.now() + DURACAO_MS);

  await prisma.sessao.create({
    data: { tokenHash: hashToken(token), usuarioId, expiraEm },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiraEm,
    path: "/",
  });
}

export async function encerrarSessao() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_SESSAO)?.value;
  if (token) {
    await prisma.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(COOKIE_SESSAO);
}
