import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Papel } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESSAO, DURACAO_MAXIMA_MS, INATIVIDADE_MS, INTERVALO_RENOVACAO_MS } from "@/lib/sessao";
import { hashToken } from "@/lib/token";

// Camada de acesso a dados (DAL): toda verificação de login passa por aqui.

export type UsuarioLogado = {
  id: string;
  nome: string;
  usuario: string;
  email: string | null;
  papel: Papel;
  trocarSenha: boolean;
};

export const getUsuarioAtual = cache(async (): Promise<UsuarioLogado | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { usuario: true },
  });

  if (!sessao || sessao.expiraEm < new Date() || !sessao.usuario.ativo) return null;

  // Inatividade: renova a expiração no máximo a cada 15 min (e nunca além do limite absoluto de 8 h).
  const agora = Date.now();
  const ultimaRenovacao = sessao.expiraEm.getTime() - INATIVIDADE_MS;
  const novaExpiracao = new Date(Math.min(agora + INATIVIDADE_MS, sessao.criadoEm.getTime() + DURACAO_MAXIMA_MS));
  if (agora - ultimaRenovacao >= INTERVALO_RENOVACAO_MS && novaExpiracao > sessao.expiraEm) {
    await prisma.sessao
      .update({ where: { id: sessao.id }, data: { expiraEm: novaExpiracao } })
      .catch(() => undefined); // se falhar, a sessão continua valendo até a expiração atual
  }

  const { id, nome, usuario, email, papel, trocarSenha } = sessao.usuario;
  return { id, nome, usuario, email, papel, trocarSenha };
});

/**
 * Exige login (e, opcionalmente, um dos papéis informados). Use em páginas e Server Actions.
 * Se o Admin redefiniu a senha do usuário, tudo no painel redireciona para "Minha conta"
 * até a troca; só a própria tela de troca passa `{ permitirTrocaPendente: true }`.
 */
export async function exigirUsuario(
  papeis?: Papel[],
  opcoes?: { permitirTrocaPendente?: boolean },
): Promise<UsuarioLogado> {
  const usuario = await getUsuarioAtual();
  if (!usuario) redirect("/login");
  if (usuario.trocarSenha && !opcoes?.permitirTrocaPendente) {
    redirect("/painel/minha-conta?aviso=trocar-senha");
  }
  if (papeis && !papeis.includes(usuario.papel)) redirect("/painel?erro=sem-permissao");
  return usuario;
}

/**
 * Quem pode ver e registrar as observações de vulnerabilidade sociofamiliar: qualquer usuário logado e
 * ativo (decisão da ONG em 27/11/2026, #40: não há distinção entre técnico e equipe). `getUsuarioAtual`
 * já descarta usuários desativados. Continua como função para a regra ficar em um lugar só.
 */
export function podeVerObservacoes(usuario: UsuarioLogado | null) {
  return usuario !== null;
}
