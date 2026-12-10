"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

// Direito do titular (LGPD art. 18, VI): só o ADMIN anonimiza ou exclui um cadastro.
// Responsável: as crianças participantes (cujos dados ele mesmo informou) vão junto, na mesma ação.
// Criança: a linha dela na composição familiar do responsável também sai.

export type EstadoExcluir = { erro?: string } | undefined;

const ExcluirSchema = z.object({
  pessoaId: z.string().min(1).max(64),
  modo: z.enum(["ANONIMIZAR", "EXCLUIR"], { error: "Escolha anonimizar ou excluir definitivamente." }),
  confirmacao: z.string().max(300),
});

const NOME_ANONIMO = "Cadastro anonimizado";
const normalizar = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

export async function excluirCadastro(_e: EstadoExcluir, formData: FormData): Promise<EstadoExcluir> {
  const admin = await exigirUsuario(["ADMIN"]);

  const dados = ExcluirSchema.safeParse({
    pessoaId: formData.get("pessoaId"),
    modo: formData.get("modo"),
    confirmacao: formData.get("confirmacao") ?? "",
  });
  if (!dados.success) return { erro: dados.error.issues[0]?.message };
  const { pessoaId, modo, confirmacao } = dados.data;

  const pessoa = await prisma.pessoa.findUnique({
    where: { id: pessoaId },
    select: {
      id: true,
      nomeCompleto: true,
      dataNascimento: true,
      anonimizadaEm: true,
      criancas: { select: { id: true, dataNascimento: true, anonimizadaEm: true } },
    },
  });
  if (!pessoa) return { erro: "Cadastro não encontrado." };
  if (modo === "ANONIMIZAR" && pessoa.anonimizadaEm) return { erro: "Este cadastro já foi anonimizado." };

  if (normalizar(confirmacao) !== normalizar(pessoa.nomeCompleto)) {
    return { erro: "O nome digitado não confere com o nome completo do cadastro." };
  }

  const criancas = pessoa.criancas;
  const ids = [pessoaId, ...criancas.map((c) => c.id)];

  await prisma.$transaction(async (tx) => {
    // A linha da composição familiar que aponta para uma criança some junto com ela.
    await tx.membroFamiliar.deleteMany({ where: { criancaId: { in: ids } } });
    // Convites ligados à pessoa ficam sem vínculo; a triagem de origem (pelo convite ou pelo modo
    // entrevista, Triagem.pessoaId) é anonimizada. Cidade, bairro e origem ficam, para as estatísticas.
    const convites = await tx.convite.findMany({
      where: { pessoaId },
      select: { triagemId: true },
    });
    const triagemIds = convites.flatMap((c) => (c.triagemId ? [c.triagemId] : []));
    await tx.convite.updateMany({ where: { pessoaId }, data: { pessoaId: null } });
    await tx.triagem.updateMany({
      where: { OR: [{ id: { in: triagemIds } }, { pessoaId }] },
      data: { nome: NOME_ANONIMO, telefone: "", cep: null, motivo: null, observacao: null },
    });

    if (modo === "EXCLUIR") {
      // Inscrições, família, consentimentos, observações e as crianças (responsavelId) caem em cascata.
      await tx.pessoa.delete({ where: { id: pessoaId } });
      return;
    }

    await tx.membroFamiliar.deleteMany({ where: { pessoaId } });
    await tx.observacaoTecnica.deleteMany({ where: { pessoaId: { in: ids } } });
    await tx.consentimento.updateMany({
      where: { pessoaId, revogadoEm: null },
      data: { revogadoEm: new Date() },
    });
    // Crianças ainda não anonimizadas: só sobram as inscrições e o ano de nascimento, sem vínculo com a família.
    for (const c of criancas.filter((c) => !c.anonimizadaEm)) {
      await tx.pessoa.update({
        where: { id: c.id },
        data: {
          ...dadosApagados(),
          responsavelId: null,
          dataNascimento: new Date(Date.UTC(c.dataNascimento.getUTCFullYear(), 0, 1)),
        },
      });
    }
    await tx.pessoa.update({
      where: { id: pessoaId },
      data: {
        ...dadosApagados(),
        responsavelId: null,
        // Mantém só o ano de nascimento (1º de janeiro) para a faixa etária.
        dataNascimento: new Date(Date.UTC(pessoa.dataNascimento.getUTCFullYear(), 0, 1)),
      },
    });
  });

  await registrarLog(
    admin.id,
    modo === "EXCLUIR" ? "EXCLUIR_PESSOA" : "ANONIMIZAR_PESSOA",
    "Pessoa",
    pessoaId,
  );
  for (const c of criancas) {
    if (modo === "EXCLUIR" || !c.anonimizadaEm) {
      await registrarLog(admin.id, modo === "EXCLUIR" ? "EXCLUIR_PESSOA" : "ANONIMIZAR_PESSOA", "Pessoa", c.id);
    }
  }
  revalidatePath("/painel/cadastros");
  revalidatePath("/painel");
  if (modo === "EXCLUIR") redirect("/painel/cadastros?excluido=1");
  revalidatePath(`/painel/cadastros/${pessoaId}`);
  redirect(`/painel/cadastros/${pessoaId}?anonimizado=1`);
}

/** Campos apagados na anonimização (bairro, cidade e UF ficam, para estatística por região). */
function dadosApagados() {
  return {
    anonimizadaEm: new Date(),
    nomeCompleto: NOME_ANONIMO,
    nomeSocial: null,
    cpf: null,
    rg: null,
    telefonePrincipal: "", // obrigatório no banco; vazio = sem contato
    telefoneSecundario: null,
    email: null,
    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    cidadeNascimento: null,
    identidadeGenero: null,
    etnia: null,
    ocupacao: null,
    redeApoioOutros: null,
    crasReferencia: null,
    beneficiosOutros: null,
    moradiaOutro: null,
    lazer: null,
    gruposOutros: null,
    problemaSaude: null,
    problemaSaudeQual: null,
    deficiencia: null,
    deficienciaQual: null,
    ubsReferencia: null,
    escola: null,
    serie: null,
    periodoEscolar: null,
    nis: null,
    condicaoSaude: null,
    condicaoSaudeQual: null,
    turnoDesejado: null,
    motivoProcura: [],
    motivoProcuraOutro: null,
  };
}
