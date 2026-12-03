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

/**
 * "Enviar link da ficha": gera um novo link de convite para uma triagem aprovada e ainda sem cadastro,
 * e invalida os anteriores não usados. O convite não tem programa (#46).
 */
export async function gerarConvite(
  _estado: EstadoConvite,
  formData: FormData,
): Promise<EstadoConvite> {
  const usuario = await exigirUsuario();
  const triagemId = String(formData.get("triagemId") ?? "");

  const token = gerarToken();
  const agora = new Date();
  const expiraEm = new Date(agora.getTime() + VALIDADE_CONVITE_DIAS * 24 * 60 * 60 * 1000);

  // Transação com trava por triagem (pg_advisory_xact_lock): dois cliques simultâneos passam um de cada
  // vez, então nunca sobram dois links válidos. As checagens ficam dentro da trava.
  const r = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"convite-" + triagemId}))`;

    const triagem = await tx.triagem.findUnique({
      where: { id: triagemId },
      select: { nome: true, telefone: true, status: true, pessoaId: true },
    });
    if (!triagem) return { erro: "Triagem não encontrada." };
    if (triagem.status !== "APROVADA") return { erro: "Só é possível enviar o link da ficha para triagem aprovada." };
    if (triagem.pessoaId) return { erro: "O cadastro desta pessoa já foi feito; não é preciso enviar o link." };

    const usado = await tx.convite.findFirst({
      where: { triagemId, usadoEm: { not: null } },
      select: { id: true },
    });
    if (usado) return { erro: "O cadastro desta pessoa já foi preenchido; não é preciso novo convite." };

    await tx.convite.updateMany({
      where: { triagemId, usadoEm: null, expiraEm: { gt: agora } },
      data: { expiraEm: agora },
    });
    const convite = await tx.convite.create({
      data: {
        tokenHash: hashToken(token),
        triagemId,
        criadoPorId: usuario.id,
        expiraEm,
      },
    });
    return { triagem, convite };
  });
  if ("erro" in r) return { erro: r.erro };
  const { triagem, convite } = r;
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
