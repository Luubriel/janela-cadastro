import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { gerarToken, hashToken } from "@/lib/token";

export const COOKIE_SESSAO = "jpf_sessao";
// Sessão curta: os computadores da ONG podem ser compartilhados.
// Limite absoluto de 8 h e expiração por inatividade de 2 h (auditoria S-15): cada uso renova `expiraEm`
// para daqui a 2 h, mas nunca além das 8 h desde o login.
export const DURACAO_MAXIMA_MS = 8 * 60 * 60 * 1000;
export const INATIVIDADE_MS = 2 * 60 * 60 * 1000;
// Para não gravar a cada requisição, a renovação só acontece se a última passou de 15 min.
export const INTERVALO_RENOVACAO_MS = 15 * 60 * 1000;

/** Apaga as sessões vencidas (limpeza oportunista, a cada login). */
export async function limparSessoesVencidas() {
  await prisma.sessao.deleteMany({ where: { expiraEm: { lt: new Date() } } });
}

export async function criarSessao(usuarioId: string) {
  const token = gerarToken();
  const expiraEm = new Date(Date.now() + INATIVIDADE_MS);
  const limiteAbsoluto = new Date(Date.now() + DURACAO_MAXIMA_MS);

  try {
    await limparSessoesVencidas();
  } catch {
    // A limpeza é só higiene: nunca impede o login.
  }

  await prisma.sessao.create({
    data: { tokenHash: hashToken(token), usuarioId, expiraEm },
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    // O cookie dura o limite absoluto; quem manda na inatividade é `expiraEm` no banco.
    expires: limiteAbsoluto,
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
