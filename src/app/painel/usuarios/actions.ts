"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { REGEX_NOME_USUARIO, REGRA_NOME_USUARIO } from "@/lib/nome-usuario";
import { prisma } from "@/lib/prisma";
import { PAPEIS_ATRIBUIVEIS } from "@/lib/rotulos";
import { gerarHashSenha } from "@/lib/senha";

const NovoUsuarioSchema = z.object({
  nome: z.string().trim().min(2, { error: "Informe o nome completo." }).max(120),
  usuario: z.string().trim().toLowerCase().regex(REGEX_NOME_USUARIO, { error: `Nome de usuário inválido. ${REGRA_NOME_USUARIO}` }),
  // E-mail é opcional (#40): a equipe não precisa informar o e-mail pessoal.
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, { error: "Informe um e-mail válido ou deixe em branco." })
    .transform((v) => (v === "" ? null : v)),
  papel: z.enum(PAPEIS_ATRIBUIVEIS, { error: "Escolha um papel." }),
  senha: z.string().min(10, { error: "A senha inicial precisa ter no mínimo 10 caracteres." }).max(200),
});

export type EstadoNovoUsuario =
  | { erro?: string; sucesso?: string; valores?: { nome: string; usuario: string; email: string; papel: string } }
  | undefined;

export async function criarUsuario(
  _estado: EstadoNovoUsuario,
  formData: FormData,
): Promise<EstadoNovoUsuario> {
  const admin = await exigirUsuario(["ADMIN"]);

  const valores = {
    nome: String(formData.get("nome") ?? ""),
    usuario: String(formData.get("usuario") ?? ""),
    email: String(formData.get("email") ?? ""),
    papel: String(formData.get("papel") ?? ""),
  };

  const dados = NovoUsuarioSchema.safeParse({ ...valores, senha: formData.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };

  const { nome, usuario, email, papel, senha } = dados.data;

  if (await prisma.usuario.findUnique({ where: { usuario }, select: { id: true } })) {
    return { erro: "Esse nome de usuário já está em uso. Escolha outro (por exemplo, com o sobrenome do meio).", valores };
  }
  if (email && (await prisma.usuario.findUnique({ where: { email }, select: { id: true } }))) {
    return { erro: "Já existe um usuário com esse e-mail.", valores };
  }

  let criado;
  try {
    criado = await prisma.usuario.create({
      data: { nome, usuario, email, papel, senhaHash: await gerarHashSenha(senha) },
    });
  } catch (e) {
    // Corrida entre duas criações com o mesmo usuário ou e-mail (violação de unicidade).
    if (typeof e === "object" && e !== null && "code" in e && e.code === "P2002") {
      return { erro: "Já existe um usuário com esse nome de usuário ou e-mail.", valores };
    }
    throw e;
  }

  await registrarLog(admin.id, "CRIAR_USUARIO", "Usuario", criado.id);
  revalidatePath("/painel/usuarios");
  return {
    sucesso: `Usuário ${nome} criado. Repasse a essa pessoa o usuário "${usuario}" e a senha inicial.`,
  };
}

export type EstadoAlterarAtivo = { erro?: string } | undefined;

/** Desativa ou reativa um usuário (nunca apaga, para manter a auditoria). */
export async function alterarAtivo(
  _estado: EstadoAlterarAtivo,
  formData: FormData,
): Promise<EstadoAlterarAtivo> {
  const admin = await exigirUsuario(["ADMIN"]);

  const id = String(formData.get("id") ?? "");
  const ativar = formData.get("ativar") === "true";

  const alvo = await prisma.usuario.findUnique({ where: { id } });
  if (!alvo) return { erro: "Usuário não encontrado." };

  if (ativar) {
    if (!alvo.ativo) {
      await prisma.usuario.update({ where: { id }, data: { ativo: true } });
      await registrarLog(admin.id, "REATIVAR_USUARIO", "Usuario", id);
    }
    revalidatePath("/painel/usuarios");
    return undefined;
  }

  if (alvo.id === admin.id) return { erro: "Você não pode desativar o próprio usuário." };

  if (alvo.ativo && alvo.papel === "ADMIN") {
    const outrosAdmins = await prisma.usuario.count({
      where: { papel: "ADMIN", ativo: true, id: { not: id } },
    });
    if (outrosAdmins === 0) return { erro: "Não é possível desativar o último administrador ativo." };
  }

  if (alvo.ativo) {
    await prisma.$transaction([
      prisma.usuario.update({ where: { id }, data: { ativo: false } }),
      prisma.sessao.deleteMany({ where: { usuarioId: id } }),
    ]);
    await registrarLog(admin.id, "DESATIVAR_USUARIO", "Usuario", id);
  }
  revalidatePath("/painel/usuarios");
  return undefined;
}

const RedefinirSenhaSchema = z.object({
  id: z.string().min(1),
  senha: z.string().min(10, { error: "A senha temporária precisa ter no mínimo 10 caracteres." }).max(200),
});

export type EstadoRedefinirSenha = { erro?: string; sucesso?: string } | undefined;

/** O Admin define uma senha temporária; o usuário é obrigado a trocá-la no próximo acesso. */
export async function redefinirSenha(
  _estado: EstadoRedefinirSenha,
  formData: FormData,
): Promise<EstadoRedefinirSenha> {
  const admin = await exigirUsuario(["ADMIN"]);

  const dados = RedefinirSenhaSchema.safeParse({
    id: formData.get("id"),
    senha: formData.get("senha"),
  });
  if (!dados.success) return { erro: dados.error.issues[0]?.message };

  const { id, senha } = dados.data;
  if (id === admin.id) {
    return { erro: "Para trocar a sua própria senha, use a página Minha conta." };
  }

  const alvo = await prisma.usuario.findUnique({ where: { id }, select: { id: true, nome: true } });
  if (!alvo) return { erro: "Usuário não encontrado." };

  const senhaHash = await gerarHashSenha(senha);
  await prisma.$transaction([
    prisma.usuario.update({ where: { id }, data: { senhaHash, trocarSenha: true } }),
    prisma.sessao.deleteMany({ where: { usuarioId: id } }),
  ]);
  await registrarLog(admin.id, "REDEFINIR_SENHA", "Usuario", id);

  return {
    sucesso: `Senha de ${alvo.nome} redefinida. Repasse a senha temporária; ela será obrigada a trocá-la ao entrar.`,
  };
}
