"use server";

import { registrarLog } from "@/lib/auditoria";
import { erroParaLog } from "@/lib/erro-log";
import { ipDoCliente } from "@/lib/limite-login";
import {
  hashIpTriagem,
  MENSAGEM_LIMITE_TRIAGEM,
  passouDoLimiteTriagem,
  registrarEnvioTriagem,
} from "@/lib/limite-triagem";
import { prisma } from "@/lib/prisma";
import { CAMPO_ISCA, CAMPOS_TRIAGEM, DadosTriagemSchema, lerCampos } from "@/lib/triagem";

export type EstadoTriagemPublica =
  | { erro?: string; enviado?: boolean; valores?: Record<string, string> }
  | undefined;

/**
 * Ação pública (sem login): cria uma triagem PENDENTE a partir do formulário do site (#46).
 * Proteção sem captcha externo: campo-isca, limite de 5 envios por hora por IP e validação Zod.
 */
export async function enviarTriagemPublica(
  _estado: EstadoTriagemPublica,
  formData: FormData,
): Promise<EstadoTriagemPublica> {
  // Campo-isca preenchido: responde como se tivesse dado certo, sem gravar nada.
  if (String(formData.get(CAMPO_ISCA) ?? "").trim() !== "") return { enviado: true };

  const valores = lerCampos(formData, CAMPOS_TRIAGEM);
  const dados = DadosTriagemSchema.safeParse(valores);
  if (!dados.success) return { erro: dados.error.issues[0]?.message, valores };
  if (!dados.data.cidade) return { erro: "Informe a cidade onde você mora.", valores };

  try {
    const ipHash = hashIpTriagem(await ipDoCliente());
    if (await passouDoLimiteTriagem(ipHash)) return { erro: MENSAGEM_LIMITE_TRIAGEM, valores };
    await registrarEnvioTriagem(ipHash);

    const criada = await prisma.triagem.create({
      data: { ...dados.data, enviadaPeloSite: true },
      select: { id: true },
    });
    await registrarLog(null, "TRIAGEM_PELO_SITE", "Triagem", criada.id);
  } catch (e) {
    console.error("Falha ao gravar triagem pelo site:", erroParaLog(e));
    return { erro: "Não foi possível enviar agora. Tente de novo em instantes.", valores };
  }
  return { enviado: true };
}
