"use server";

import { redirect } from "next/navigation";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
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
  const usuario = await prisma.usuario.findUnique({ where: { email } });

  hashFalso ??= gerarHashSenha("senha-inexistente");
  const senhaOk = await verificarSenha(senha, usuario?.senhaHash ?? (await hashFalso));

  if (!usuario || !usuario.ativo || !senhaOk) {
    return { erro: "E-mail ou senha incorretos.", email };
  }

  await criarSessao(usuario.id);
  await registrarLog(usuario.id, "LOGIN");
  redirect("/painel");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
