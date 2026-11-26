"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { soDigitos } from "@/lib/mascaras";
import { prisma } from "@/lib/prisma";
import { gerarToken, hashToken } from "@/lib/token";

const VALIDADE_CONVITE_DIAS = 7;

export type EstadoConvite =
  | { erro?: string; link?: string; whatsapp?: string; validoAte?: string }
  | undefined;

async function origemDoSite() {
  const configurada = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configurada) return configurada;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Gera um novo link de convite para uma triagem aprovada e invalida os anteriores não usados. */
export async function gerarConvite(
  _estado: EstadoConvite,
  formData: FormData,
): Promise<EstadoConvite> {
  const usuario = await exigirUsuario();
  const triagemId = String(formData.get("triagemId") ?? "");

  const triagem = await prisma.triagem.findUnique({ where: { id: triagemId } });
  if (!triagem) return { erro: "Triagem não encontrada." };
  if (triagem.status !== "APROVADA") {
    return { erro: "Só é possível gerar convite para triagem aprovada." };
  }

  const usado = await prisma.convite.findFirst({
    where: { triagemId, usadoEm: { not: null } },
    select: { id: true },
  });
  if (usado) return { erro: "O cadastro desta pessoa já foi preenchido; não é preciso novo convite." };

  const token = gerarToken();
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + VALIDADE_CONVITE_DIAS * 24 * 60 * 60 * 1000);

  const [, convite] = await prisma.$transaction([
    prisma.convite.updateMany({
      where: { triagemId, usadoEm: null, expiraEm: { gt: agora } },
      data: { expiraEm: agora },
    }),
    prisma.convite.create({
      data: {
        tokenHash: hashToken(token),
        programa: triagem.programa,
        triagemId,
        criadoPorId: usuario.id,
        expiraEm,
      },
    }),
  ]);
  await registrarLog(usuario.id, "GERAR_CONVITE", "Convite", convite.id);

  const link = `${await origemDoSite()}/cadastro/${token}`;
  const primeiroNome = triagem.nome.trim().split(/\s+/)[0];
  const mensagem =
    `Olá, ${primeiroNome}! Aqui é da Associação Janela para o Futuro. ` +
    `Para continuar o seu cadastro, acesse o link abaixo (vale por ${VALIDADE_CONVITE_DIAS} dias e só pode ser usado uma vez): ${link}`;
  const whatsapp = `https://wa.me/55${soDigitos(triagem.telefone)}?text=${encodeURIComponent(mensagem)}`;

  revalidatePath("/painel/triagem");
  return {
    link,
    whatsapp,
    validoAte: expiraEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
  };
}
