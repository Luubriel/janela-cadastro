import "server-only";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token";

// Limite do formulário público de triagem (#46): 5 envios por hora por IP, guardado no banco (funciona
// em serverless, como o limite de login). Só o hash do IP é guardado, e os registros duram até 24h.
const JANELA_MS = 60 * 60 * 1000;
const MAX_ENVIOS_POR_IP = 5;
const GUARDAR_MS = 24 * 60 * 60 * 1000;

export const MENSAGEM_LIMITE_TRIAGEM =
  "Recebemos muitos envios desta conexão. Aguarde um pouco e tente de novo, ou fale com a equipe pelo WhatsApp.";

/** Sem IP conhecido, todos caem no mesmo grupo (limite mais apertado, mas nunca sem limite). */
export function hashIpTriagem(ip: string | null) {
  return hashToken(`triagem:${ip ?? "sem-ip"}`);
}

export async function passouDoLimiteTriagem(ipHash: string) {
  const desde = new Date(Date.now() - JANELA_MS);
  const envios = await prisma.envioTriagemPublica.count({ where: { ipHash, criadoEm: { gte: desde } } });
  return envios >= MAX_ENVIOS_POR_IP;
}

export async function registrarEnvioTriagem(ipHash: string) {
  await prisma.envioTriagemPublica.create({ data: { ipHash } });
  // Limpeza oportunista: sem tarefa agendada, cada envio apaga o que passou de 24h.
  await prisma.envioTriagemPublica.deleteMany({ where: { criadoEm: { lt: new Date(Date.now() - GUARDAR_MS) } } });
}
