"use server";

import { registrarLog } from "@/lib/auditoria";
import {
  cpfJaCadastrado,
  criarResponsavelComCriancas,
  erroDeCpfDuplicado,
  MENSAGEM_CPF_DUPLICADO,
  validarCadastro,
  type EstadoCadastro,
} from "@/lib/cadastro-servidor";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";

class TriagemIndisponivel extends Error {}

const MENSAGEM_INDISPONIVEL =
  "Esta triagem não está mais aprovada ou já tem cadastro. Volte para a triagem e confira.";

/**
 * "Preencher cadastro agora" (modo entrevista, #46): a equipe preenche a ficha do responsável a partir
 * de uma triagem aprovada. Cada triagem gera no máximo um cadastro (Triagem.pessoaId é único). Não
 * inscreve em programa: o colaborador inscreve na ficha (#44).
 */
export async function criarCadastroDaTriagem(
  _estado: EstadoCadastro,
  formData: FormData,
): Promise<EstadoCadastro> {
  const usuario = await exigirUsuario();
  const triagemId = String(formData.get("triagemId") ?? "");

  const validado = validarCadastro(formData.get("dados"));
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  if (await cpfJaCadastrado(dados.cpf)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };

  let pessoaId: string;
  try {
    pessoaId = await prisma.$transaction(async (tx) => {
      // Mesma trava do convite: duas abas da mesma triagem passam uma de cada vez.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"convite-" + triagemId}))`;
      const triagem = await tx.triagem.findUnique({
        where: { id: triagemId },
        select: { status: true, pessoaId: true, convites: { where: { usadoEm: { not: null } }, select: { id: true } } },
      });
      if (!triagem || triagem.status !== "APROVADA" || triagem.pessoaId || triagem.convites.length > 0) {
        throw new TriagemIndisponivel();
      }

      const id = await criarResponsavelComCriancas(tx, dados, "PAINEL");
      // pessoaId = null na condição: se o link da ficha foi usado nesse meio tempo, nada é gravado.
      const { count } = await tx.triagem.updateMany({
        where: { id: triagemId, pessoaId: null },
        data: { pessoaId: id },
      });
      if (count === 0) throw new TriagemIndisponivel();
      // O link da ficha ainda não usado perde a validade: a família já tem cadastro.
      const agora = new Date();
      await tx.convite.updateMany({
        where: { triagemId, usadoEm: null, expiraEm: { gt: agora } },
        data: { expiraEm: agora },
      });
      return id;
    });
    await registrarLog(usuario.id, "CRIAR_PESSOA", "Pessoa", pessoaId);
  } catch (e) {
    if (e instanceof TriagemIndisponivel) return { erro: MENSAGEM_INDISPONIVEL };
    if (erroDeCpfDuplicado(e)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
    console.error("Falha ao gravar cadastro da triagem:", erroParaLog(e));
    return { erro: "Não foi possível salvar o cadastro agora. Tente de novo em instantes." };
  }

  return { sucesso: { nome: dados.nomeCompleto, id: pessoaId } };
}
