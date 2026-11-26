"use server";

import { cookies } from "next/headers";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { gerarHashSenha, verificarSenha } from "@/lib/senha";
import { COOKIE_SESSAO } from "@/lib/sessao";
import { hashToken } from "@/lib/token";

const TrocaSenhaSchema = z
  .object({
    senhaAtual: z.string().min(1, { error: "Informe a senha atual." }),
    novaSenha: z.string().min(10, { error: "A nova senha precisa ter no mínimo 10 caracteres." }).max(200),
    confirmacao: z.string(),
  })
  .refine((d) => d.novaSenha === d.confirmacao, {
    error: "A confirmação não é igual à nova senha.",
    path: ["confirmacao"],
  });

export type EstadoTrocaSenha = { erro?: string; sucesso?: string } | undefined;

export async function trocarSenha(
  _estado: EstadoTrocaSenha,
  formData: FormData,
): Promise<EstadoTrocaSenha> {
  const atual = await exigirUsuario(undefined, { permitirTrocaPendente: true });

  const dados = TrocaSenhaSchema.safeParse({
    senhaAtual: formData.get("senhaAtual"),
    novaSenha: formData.get("novaSenha"),
    confirmacao: formData.get("confirmacao"),
  });
  if (!dados.success) return { erro: dados.error.issues[0]?.message };

  const usuario = await prisma.usuario.findUnique({ where: { id: atual.id } });
  if (!usuario || !(await verificarSenha(dados.data.senhaAtual, usuario.senhaHash))) {
    return { erro: "A senha atual está incorreta." };
  }
  if (dados.data.novaSenha === dados.data.senhaAtual) {
    return { erro: "A nova senha precisa ser diferente da atual." };
  }

  const senhaHash = await gerarHashSenha(dados.data.novaSenha);
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;

  // Encerra as outras sessões deste usuário (outros computadores); mantém a atual.
  await prisma.$transaction([
    prisma.usuario.update({ where: { id: usuario.id }, data: { senhaHash, trocarSenha: false } }),
    prisma.sessao.deleteMany({
      where: {
        usuarioId: usuario.id,
        ...(token ? { tokenHash: { not: hashToken(token) } } : {}),
      },
    }),
  ]);
  await registrarLog(usuario.id, "TROCAR_SENHA", "Usuario", usuario.id);

  return { sucesso: "Senha alterada com sucesso." };
}
