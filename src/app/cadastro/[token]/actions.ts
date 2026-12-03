"use server";

import { registrarLog } from "@/lib/auditoria";
import {
  criarResponsavelComCriancas,
  erroDeCpfDuplicado,
  validarCadastro,
  type EstadoCadastro,
} from "@/lib/cadastro-servidor";
import { ACAO_CPF_EM_CONFLITO } from "@/lib/duplicidade";
import { erroParaLog } from "@/lib/erro-log";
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
    select: { usadoEm: true, expiraEm: true },
  });
  if (!convite || convite.usadoEm || convite.expiraEm <= new Date()) return { erro: MENSAGEM_LINK };

  // O convite não tem programa (#46): o cadastro cria o responsável e as crianças sem inscrição, e o
  // colaborador inscreve na ficha (#44).
  const validado = validarCadastro(formData.get("dados"));
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  // S-10: a rota pública nunca confirma que um CPF já existe (senão, com um link válido, dava para testar
  // CPFs de outras pessoas). O envio é aceito; se o CPF já pertence a outro cadastro, ele é descartado
  // desta ficha e o fato fica no log, para a equipe ver o alerta na ficha e resolver.
  async function gravar(descartarCpf: boolean) {
    return prisma.$transaction(async (tx) => {
      // O convite é consumido primeiro: se alguém usou o link (ou ele expirou) nesse meio tempo, aborta.
      const agora = new Date();
      const { count } = await tx.convite.updateMany({
        where: { tokenHash, usadoEm: null, expiraEm: { gt: agora } },
        data: { usadoEm: agora },
      });
      if (count === 0) throw new ConviteIndisponivel();
      const { triagemId } = await tx.convite.findUniqueOrThrow({ where: { tokenHash }, select: { triagemId: true } });

      let conflito = descartarCpf;
      if (dados.cpf && !conflito) {
        conflito = (await tx.pessoa.findUnique({ where: { cpf: dados.cpf }, select: { id: true } })) !== null;
      }
      const id = await criarResponsavelComCriancas(tx, conflito ? { ...dados, cpf: null } : dados, "CONVITE");
      await tx.convite.update({ where: { tokenHash }, data: { pessoaId: id } });
      // Cada triagem gera no máximo um cadastro (#46): se a equipe já preencheu pelo modo entrevista,
      // o link não vale mais e nada é gravado.
      if (triagemId) {
        const r = await tx.triagem.updateMany({ where: { id: triagemId, pessoaId: null }, data: { pessoaId: id } });
        if (r.count === 0) throw new ConviteIndisponivel();
      }
      return { id, conflito };
    });
  }

  try {
    let r;
    try {
      r = await gravar(false);
    } catch (e) {
      // Corrida rara: outro cadastro com o mesmo CPF entrou entre a checagem e a gravação.
      if (!erroDeCpfDuplicado(e)) throw e;
      r = await gravar(true);
    }
    await registrarLog(null, "CADASTRO_VIA_CONVITE", "Pessoa", r.id);
    if (r.conflito) await registrarLog(null, ACAO_CPF_EM_CONFLITO, "Pessoa", r.id);
  } catch (e) {
    if (e instanceof ConviteIndisponivel) return { erro: MENSAGEM_LINK };
    console.error("Falha ao gravar cadastro via convite:", erroParaLog(e));
    return { erro: "Não foi possível enviar o cadastro agora. Tente de novo em instantes." };
  }

  return { sucesso: { nome: dados.nomeCompleto } };
}
