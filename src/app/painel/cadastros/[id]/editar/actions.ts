"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { registrarLog } from "@/lib/auditoria";
import {
  atualizarPessoa,
  erroDeCpfDuplicado,
  MENSAGEM_CPF_DUPLICADO,
  validarCadastro,
  type EstadoCadastro,
} from "@/lib/cadastro-servidor";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";
import { CODIGO_SCFV, ehScfv } from "@/lib/programa-scfv";

/** Edita a ficha de quem já está cadastrado. Consentimentos e inscrições não são tocados. */
export async function editarCadastro(_estado: EstadoCadastro, formData: FormData): Promise<EstadoCadastro> {
  const usuario = await exigirUsuario();

  const pessoaId = String(formData.get("pessoaId") ?? "");
  const pessoa = pessoaId
    ? await prisma.pessoa.findUnique({
        where: { id: pessoaId },
        select: {
          id: true,
          anonimizadaEm: true,
          inscricoes: { select: { programa: { select: { codigo: true } } } },
          consentimentos: {
            where: { tipo: "DADOS_SENSIVEIS" },
            orderBy: { aceitoEm: "desc" },
            take: 1,
            select: { aceito: true, revogadoEm: true },
          },
        },
      })
    : null;
  if (!pessoa) return { erro: "Cadastro não encontrado." };
  if (pessoa.anonimizadaEm) return { erro: "Este cadastro foi anonimizado e não pode ser editado." };

  // Com inscrição no SCFV, valem os campos da criança (escola, série, período); ver `programa-scfv.ts`.
  const programa = { codigo: pessoa.inscricoes.some((i) => ehScfv(i.programa)) ? CODIGO_SCFV : null };
  const consentimento = pessoa.consentimentos[0];
  const validado = validarCadastro(formData.get("dados"), programa, {
    dadosSensiveis: Boolean(consentimento?.aceito && !consentimento.revogadoEm),
  });
  if (!validado.ok) return { erro: validado.erro, etapa: validado.etapa };
  const { dados } = validado;

  if (dados.cpf) {
    const outra = await prisma.pessoa.findFirst({
      where: { cpf: dados.cpf, id: { not: pessoa.id } },
      select: { id: true },
    });
    if (outra) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Confere de novo dentro da transação: se o consentimento foi revogado agora há pouco, nada sensível é gravado.
      const vigente = await tx.consentimento.findFirst({
        where: { pessoaId: pessoa.id, tipo: "DADOS_SENSIVEIS" },
        orderBy: { aceitoEm: "desc" },
        select: { aceito: true, revogadoEm: true },
      });
      const semSensiveis = !(vigente?.aceito && !vigente.revogadoEm);
      await atualizarPessoa(
        tx,
        pessoa.id,
        semSensiveis
          ? { ...dados, etnia: null, identidadeGenero: null, problemaSaude: null, problemaSaudeQual: null, deficiencia: null, deficienciaQual: null }
          : dados,
      );
    });
    await registrarLog(usuario.id, "EDITAR_PESSOA", "Pessoa", pessoa.id);
  } catch (e) {
    if (erroDeCpfDuplicado(e)) return { erro: MENSAGEM_CPF_DUPLICADO, etapa: 1 };
    console.error("Falha ao editar cadastro:", erroParaLog(e));
    return { erro: "Não foi possível salvar as alterações agora. Tente de novo em instantes." };
  }

  revalidatePath(`/painel/cadastros/${pessoa.id}`);
  revalidatePath("/painel/cadastros");
  redirect(`/painel/cadastros/${pessoa.id}?editado=1`);
}
