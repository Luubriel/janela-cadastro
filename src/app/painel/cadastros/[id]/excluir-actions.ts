"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

// Direito do titular (LGPD art. 18, VI): só o ADMIN anonimiza ou exclui um cadastro.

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
    select: { id: true, nomeCompleto: true, dataNascimento: true, anonimizadaEm: true },
  });
  if (!pessoa) return { erro: "Cadastro não encontrado." };
  if (modo === "ANONIMIZAR" && pessoa.anonimizadaEm) return { erro: "Este cadastro já foi anonimizado." };

  if (normalizar(confirmacao) !== normalizar(pessoa.nomeCompleto)) {
    return { erro: "O nome digitado não confere com o nome completo do cadastro." };
  }

  await prisma.$transaction(async (tx) => {
    // Convites ligados à pessoa ficam sem vínculo; a triagem de origem (nome e telefone) é anonimizada.
    const convites = await tx.convite.findMany({
      where: { pessoaId },
      select: { triagemId: true },
    });
    const triagemIds = convites.flatMap((c) => (c.triagemId ? [c.triagemId] : []));
    await tx.convite.updateMany({ where: { pessoaId }, data: { pessoaId: null } });
    if (triagemIds.length > 0) {
      await tx.triagem.updateMany({
        where: { id: { in: triagemIds } },
        data: { nome: NOME_ANONIMO, telefone: "", cep: null, observacao: null },
      });
    }

    if (modo === "EXCLUIR") {
      // Inscrições, família, consentimentos e observações caem em cascata.
      await tx.pessoa.delete({ where: { id: pessoaId } });
      return;
    }

    await tx.membroFamiliar.deleteMany({ where: { pessoaId } });
    await tx.observacaoTecnica.deleteMany({ where: { pessoaId } });
    await tx.consentimento.updateMany({
      where: { pessoaId, revogadoEm: null },
      data: { revogadoEm: new Date() },
    });
    await tx.pessoa.update({
      where: { id: pessoaId },
      data: {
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
        complemento: null, // bairro, cidade e UF ficam, para estatística por região
        cidadeNascimento: null,
        // Mantém só o ano de nascimento (1º de janeiro) para a faixa etária.
        dataNascimento: new Date(Date.UTC(pessoa.dataNascimento.getUTCFullYear(), 0, 1)),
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
      },
    });
  });

  await registrarLog(
    admin.id,
    modo === "EXCLUIR" ? "EXCLUIR_PESSOA" : "ANONIMIZAR_PESSOA",
    "Pessoa",
    pessoaId,
  );
  revalidatePath("/painel/cadastros");
  revalidatePath("/painel");
  if (modo === "EXCLUIR") redirect("/painel/cadastros?excluido=1");
  revalidatePath(`/painel/cadastros/${pessoaId}`);
  redirect(`/painel/cadastros/${pessoaId}?anonimizado=1`);
}
