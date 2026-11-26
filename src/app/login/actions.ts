"use server";

import { redirect } from "next/navigation";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import {
  estaBloqueado,
  hashEmailLogin,
  ipDoCliente,
  limparTentativas,
  MENSAGEM_BLOQUEIO,
  registrarFalhaLogin,
} from "@/lib/limite-login";
import { prisma } from "@/lib/prisma";
import { criarSessao, encerrarSessao } from "@/lib/sessao";
import { gerarHashSenha, verificarSenha } from "@/lib/senha";

const LoginSchema = z.object({
  email: z.email({ error: "Informe um e-mail válido." }).trim().toLowerCase(),
  senha: z.string().min(1, { error: "Informe a senha." }),
});

export type EstadoLogin = { erro?: string; email?: string } | undefined;

// Hash "falso" usado quando o e-mail não existe, para a resposta demorar o mesmo
// tempo e não revelar quais e-mails estão cadastrados.
let hashFalso: Promise<string> | undefined;

export async function entrar(_estado: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const dados = LoginSchema.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
  });

  if (!dados.success) {
    return { erro: dados.error.issues[0]?.message, email: String(formData.get("email") ?? "") };
  }

  const { email, senha } = dados.data;
  const emailHash = hashEmailLogin(email);
  const ip = await ipDoCliente();

  const bloqueado = await estaBloqueado(emailHash, ip);
  const usuario = await prisma.usuario.findUnique({ where: { email } });

  // A verificação roda mesmo quando bloqueado (e com hash falso se o e-mail não existe),
  // para a resposta demorar o mesmo tempo e não revelar nada.
  hashFalso ??= gerarHashSenha("senha-inexistente");
  const senhaOk = await verificarSenha(senha, usuario?.senhaHash ?? (await hashFalso));

  if (bloqueado) {
    await registrarLog(null, "LOGIN_BLOQUEADO");
    return { erro: MENSAGEM_BLOQUEIO, email };
  }

  if (!usuario || !usuario.ativo || !senhaOk) {
    await registrarFalhaLogin(emailHash, ip);
    // O log não guarda o e-mail digitado; só o usuário, quando ele existe.
    await registrarLog(usuario?.id ?? null, "LOGIN_FALHOU");
    return { erro: "E-mail ou senha incorretos.", email };
  }

  await limparTentativas(emailHash);
  await criarSessao(usuario.id);
  await registrarLog(usuario.id, "LOGIN");
  redirect("/painel");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
