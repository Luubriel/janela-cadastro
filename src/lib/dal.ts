import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Papel } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESSAO } from "@/lib/sessao";
import { hashToken } from "@/lib/token";

// Camada de acesso a dados (DAL): toda verificação de login passa por aqui.

export type UsuarioLogado = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
};

export const getUsuarioAtual = cache(async (): Promise<UsuarioLogado | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { usuario: true },
  });

  if (!sessao || sessao.expiraEm < new Date() || !sessao.usuario.ativo) return null;

  const { id, nome, email, papel } = sessao.usuario;
  return { id, nome, email, papel };
});

/** Exige login (e, opcionalmente, um dos papéis informados). Use em páginas e Server Actions. */
export async function exigirUsuario(papeis?: Papel[]): Promise<UsuarioLogado> {
  const usuario = await getUsuarioAtual();
  if (!usuario) redirect("/login");
  if (papeis && !papeis.includes(usuario.papel)) redirect("/painel?erro=sem-permissao");
  return usuario;
}

/** Quem pode ver as observações de vulnerabilidade sociofamiliar. */
export function podeVerObservacoes(usuario: UsuarioLogado) {
  return usuario.papel === "ADMIN" || usuario.papel === "TECNICO";
}
