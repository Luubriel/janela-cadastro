import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token";

// Limite de tentativas de login, guardado no banco (funciona em serverless).
const JANELA_MS = 15 * 60 * 1000;
const MAX_FALHAS_POR_CONTA = 5;
const MAX_FALHAS_POR_IP = 20;
const GUARDAR_MS = 24 * 60 * 60 * 1000;

export const MENSAGEM_BLOQUEIO = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";

/**
 * Hash do identificador já normalizado (o nome de usuário, ou o que foi digitado quando não existe
 * conta): o texto nunca vai para esta tabela. Quem entra pelo e-mail conta na mesma chave do nome de
 * usuário da conta, para o limite não dobrar alternando entre os dois.
 */
export function hashIdentificadorLogin(identificador: string) {
  return hashToken(identificador.trim().toLowerCase());
}

/** IP do cliente: primeiro valor de x-forwarded-for (a Vercel preenche) ou x-real-ip. */
export async function ipDoCliente(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
  return ip ? ip.slice(0, 64) : null;
}

/** true se a conta (5 falhas) ou o IP (20 falhas) passou do limite nos últimos 15 minutos. */
export async function estaBloqueado(identificadorHash: string, ip: string | null): Promise<boolean> {
  const desde = new Date(Date.now() - JANELA_MS);
  const [porConta, porIp] = await Promise.all([
    prisma.tentativaLogin.count({ where: { identificadorHash, criadoEm: { gte: desde } } }),
    ip ? prisma.tentativaLogin.count({ where: { ip, criadoEm: { gte: desde } } }) : 0,
  ]);
  return porConta >= MAX_FALHAS_POR_CONTA || porIp >= MAX_FALHAS_POR_IP;
}

export async function registrarFalhaLogin(identificadorHash: string, ip: string | null) {
  await prisma.tentativaLogin.create({ data: { identificadorHash, ip } });
  // Limpeza oportunista: sem tarefa agendada, cada falha também apaga o que passou de 24h.
  await prisma.tentativaLogin.deleteMany({ where: { criadoEm: { lt: new Date(Date.now() - GUARDAR_MS) } } });
}

/** Login bem-sucedido: zera as falhas daquela conta e apaga registros com mais de 24h. */
export async function limparTentativas(identificadorHash: string) {
  await prisma.tentativaLogin.deleteMany({
    where: { OR: [{ identificadorHash }, { criadoEm: { lt: new Date(Date.now() - GUARDAR_MS) } }] },
  });
}
