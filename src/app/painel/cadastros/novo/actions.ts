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

/**
 * Modo entrevista: a equipe preenche a ficha do responsável durante o atendimento. Não inscreve em
 * programa: o colaborador inscreve na ficha (#44).
 */
export async function criarCadastroPainel(
  _estado: EstadoCadastro,
  formData: FormData,
): Promise<EstadoCadastro> {
  const usuario = await exigirUsuario();

  const validado = validarCadastro(formData.get("dados"));
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  if (await cpfJaCadastrado(dados.cpf)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };

  let pessoaId: string;
  try {
    pessoaId = await prisma.$transaction((tx) => criarResponsavelComCriancas(tx, dados, "PAINEL"));
    await registrarLog(usuario.id, "CRIAR_PESSOA", "Pessoa", pessoaId);
  } catch (e) {
    if (erroDeCpfDuplicado(e)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
    console.error("Falha ao gravar cadastro no painel:", erroParaLog(e));
    return { erro: "Não foi possível salvar o cadastro agora. Tente de novo em instantes." };
  }

  return { sucesso: { nome: dados.nomeCompleto, id: pessoaId } };
}
