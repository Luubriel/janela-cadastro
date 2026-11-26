"use server";

import { registrarLog } from "@/lib/auditoria";
import {
  cpfJaCadastrado,
  criarPessoaComInscricao,
  erroDeCpfDuplicado,
  MENSAGEM_CPF_DUPLICADO,
  validarCadastro,
  type EstadoCadastro,
} from "@/lib/cadastro-servidor";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token";

class ConviteIndisponivel extends Error {}

const MENSAGEM_LINK = "Este link não é mais válido. Fale com a equipe da Janela para o Futuro.";

/** Ação pública: grava o cadastro de quem recebeu o convite. Não exige login; o token é a credencial. */
export async function enviarCadastroConvite(
  _estado: EstadoCadastro,
  formData: FormData,
): Promise<EstadoCadastro> {
  const tokenHash = hashToken(String(formData.get("token") ?? ""));

  const convite = await prisma.convite.findUnique({
    where: { tokenHash },
    select: { programa: true, usadoEm: true, expiraEm: true },
  });
  if (!convite || convite.usadoEm || convite.expiraEm <= new Date()) return { erro: MENSAGEM_LINK };

  const validado = validarCadastro(formData.get("dados"), convite.programa);
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  if (await cpfJaCadastrado(dados.cpf)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };

  try {
    const pessoaId = await prisma.$transaction(async (tx) => {
      // O convite é consumido primeiro: se alguém usou o link (ou ele expirou) nesse meio tempo, aborta.
      const agora = new Date();
      const { count } = await tx.convite.updateMany({
        where: { tokenHash, usadoEm: null, expiraEm: { gt: agora } },
        data: { usadoEm: agora },
      });
      if (count === 0) throw new ConviteIndisponivel();

      const id = await criarPessoaComInscricao(tx, dados, convite.programa, "CONVITE");
      await tx.convite.update({ where: { tokenHash }, data: { pessoaId: id } });
      return id;
    });
    await registrarLog(null, "CADASTRO_VIA_CONVITE", "Pessoa", pessoaId);
  } catch (e) {
    if (e instanceof ConviteIndisponivel) return { erro: MENSAGEM_LINK };
    if (erroDeCpfDuplicado(e)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
    console.error("Falha ao gravar cadastro via convite", e);
    return { erro: "Não foi possível enviar o cadastro agora. Tente de novo em instantes." };
  }

  return { sucesso: { nome: dados.nomeCompleto } };
}
