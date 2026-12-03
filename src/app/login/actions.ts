"use server";

import { redirect } from "next/navigation";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import {
  estaBloqueado,
  hashIdentificadorLogin,
  ipDoCliente,
  limparTentativas,
  MENSAGEM_BLOQUEIO,
  registrarFalhaLogin,
} from "@/lib/limite-login";
import { normalizarIdentificador } from "@/lib/nome-usuario";
import { prisma } from "@/lib/prisma";
import { criarSessao, encerrarSessao } from "@/lib/sessao";
import { gerarHashSenha, verificarSenha } from "@/lib/senha";

// O login é pelo nome de usuário (#40). Durante a transição, quem ainda tem e-mail cadastrado também
// pode entrar com ele: se o texto tem "@", é tratado como e-mail (nomes de usuário não têm "@").
const LoginSchema = z.object({
  usuario: z.string().max(254).transform(normalizarIdentificador).pipe(z.string().min(1, { error: "Informe o usuário." })),
  senha: z.string().min(1, { error: "Informe a senha." }).max(200),
});

export type EstadoLogin = { erro?: string; usuario?: string } | undefined;

// Hash "falso" usado quando o usuário não existe, para a resposta demorar o mesmo
// tempo e não revelar quais usuários estão cadastrados.
let hashFalso: Promise<string> | undefined;

export async function entrar(_estado: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const digitado = String(formData.get("usuario") ?? "").slice(0, 254);
  const dados = LoginSchema.safeParse({ usuario: digitado, senha: formData.get("senha") ?? "" });

  if (!dados.success) {
    return { erro: dados.error.issues[0]?.message, usuario: digitado };
  }

  const { usuario: identificador, senha } = dados.data;
  const conta = await prisma.usuario.findUnique({
    where: identificador.includes("@") ? { email: identificador } : { usuario: identificador },
  });
  // A chave do limite é a conta (pelo nome de usuário), qualquer que seja o identificador digitado.
  const chave = hashIdentificadorLogin(conta?.usuario ?? identificador);
  const ip = await ipDoCliente();
  const bloqueado = await estaBloqueado(chave, ip);

  // A verificação roda mesmo quando bloqueado (e com hash falso se o usuário não existe),
  // para a resposta demorar o mesmo tempo e não revelar nada.
  hashFalso ??= gerarHashSenha("senha-inexistente");
  const senhaOk = await verificarSenha(senha, conta?.senhaHash ?? (await hashFalso));

  if (bloqueado) {
    await registrarLog(null, "LOGIN_BLOQUEADO");
    return { erro: MENSAGEM_BLOQUEIO, usuario: digitado };
  }

  if (!conta || !conta.ativo || !senhaOk) {
    await registrarFalhaLogin(chave, ip);
    // O log não guarda o que foi digitado; só o usuário, quando ele existe.
    await registrarLog(conta?.id ?? null, "LOGIN_FALHOU");
    return { erro: "Usuário ou senha incorretos.", usuario: digitado };
  }

  await limparTentativas(chave);
  await criarSessao(conta.id);
  await registrarLog(conta.id, "LOGIN");
  redirect("/painel");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
