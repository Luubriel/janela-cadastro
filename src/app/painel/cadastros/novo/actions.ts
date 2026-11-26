"use server";

import { Programa } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import {
  cpfJaCadastrado,
  criarPessoaComInscricao,
  erroDeCpfDuplicado,
  MENSAGEM_CPF_DUPLICADO,
  validarCadastro,
  type EstadoCadastro,
} from "@/lib/cadastro-servidor";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";

/** Modo entrevista: a equipe preenche a ficha durante o atendimento. */
export async function criarCadastroPainel(
  _estado: EstadoCadastro,
  formData: FormData,
): Promise<EstadoCadastro> {
  const usuario = await exigirUsuario();

  const programa = String(formData.get("programa") ?? "");
  if (!(Object.values(Programa) as string[]).includes(programa)) {
    return { erro: "Escolha o programa.", etapa: 1 };
  }

  const validado = validarCadastro(formData.get("dados"), programa as Programa);
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  if (await cpfJaCadastrado(dados.cpf)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };

  try {
    const pessoaId = await prisma.$transaction((tx) =>
      criarPessoaComInscricao(tx, dados, programa as Programa, "PAINEL"),
    );
    await registrarLog(usuario.id, "CRIAR_PESSOA", "Pessoa", pessoaId);
  } catch (e) {
    if (erroDeCpfDuplicado(e)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
    console.error("Falha ao gravar cadastro no painel:", erroParaLog(e));
    return { erro: "Não foi possível salvar o cadastro agora. Tente de novo em instantes." };
  }

  return { sucesso: { nome: dados.nomeCompleto } };
}
