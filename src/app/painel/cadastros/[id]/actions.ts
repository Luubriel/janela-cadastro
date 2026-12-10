"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { Turno } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import { dataValida } from "@/lib/cadastro";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { prisma } from "@/lib/prisma";
import { programaAtivo } from "@/lib/programas-servidor";
import { bloqueioInscricaoScfv, ehScfv, usaTurno } from "@/lib/programa-scfv";
import { AVISO_SEM_GERANDO_FALCOES, ehDecolagem, lancaNaGerandoFalcoes } from "@/lib/programas";
import { VERSAO_TERMOS } from "@/lib/termos";

export type EstadoAcao = { erro?: string; sucesso?: string } | undefined;

const ERRO_GENERICO = "Não foi possível concluir agora. Tente de novo em instantes.";
const Id = z.string().min(1).max(64);
const TurnoSchema = z.enum(Turno, { error: "Escolha o turno (manhã ou tarde)." });

function atualizarTela(pessoaId: string) {
  // A ficha do responsável também mostra as inscrições das crianças: revalida as fichas em geral.
  revalidatePath("/painel/cadastros/[id]", "page");
  revalidatePath(`/painel/cadastros/${pessoaId}`);
  revalidatePath("/painel/cadastros");
  revalidatePath("/painel");
}

/**
 * Ativa uma inscrição que está na lista de espera ou desligada (reativar). Não há limite de vagas
 * (decisão da ONG, #45). No SCFV, ativar pede o turno; a faixa etária é só aviso na ficha.
 */
export async function ativarInscricao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const reativando = formData.get("reativar") === "1";

  try {
    const insc = await prisma.inscricao.findUnique({
      where: { id: id.data },
      include: { programa: { select: { codigo: true } } },
    });
    if (!insc) return { erro: "Inscrição não encontrada." };
    if (insc.status === "ATIVA") return { erro: "Esta inscrição já está ativa." };

    let turno: Turno | null = null;
    if (usaTurno(insc.programa)) {
      const t = TurnoSchema.safeParse(formData.get("turno"));
      if (!t.success) return { erro: t.error.issues[0].message };
      turno = t.data;
    }

    // A condição de status vai no próprio update: dois cliques ao mesmo tempo não ativam duas vezes.
    const { count } = await prisma.inscricao.updateMany({
      where: { id: insc.id, status: { not: "ATIVA" } },
      data: { status: "ATIVA", turno, aprovadoPorId: usuario.id, aprovadoEm: new Date() },
    });
    if (count === 0) return { erro: "Esta inscrição já está ativa." };
    await registrarLog(usuario.id, reativando ? "ALTERAR_INSCRICAO" : "APROVAR_INSCRICAO", "Inscricao", insc.id);
    atualizarTela(insc.pessoaId);
    return { sucesso: reativando ? "Inscrição reativada." : "Inscrição ativada." };
  } catch (e) {
    console.error("Falha ao ativar inscrição:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
}

/** Troca (ou define, se estiver sem) o turno de uma inscrição ativa no SCFV. */
export async function trocarTurno(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  const t = TurnoSchema.safeParse(formData.get("turno"));
  if (!id.success) return { erro: ERRO_GENERICO };
  if (!t.success) return { erro: t.error.issues[0].message };

  const insc = await prisma.inscricao.findUnique({
    where: { id: id.data },
    include: { programa: { select: { codigo: true } } },
  });
  if (!insc || !usaTurno(insc.programa) || insc.status !== "ATIVA") {
    return { erro: "Só é possível trocar o turno de uma inscrição ativa no SCFV." };
  }
  if (insc.turno === t.data) return { erro: "A criança já está neste turno." };
  await prisma.inscricao.update({ where: { id: insc.id }, data: { turno: t.data } });
  await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", insc.id);
  atualizarTela(insc.pessoaId);
  return { sucesso: "Turno alterado." };
}

export async function desligarInscricao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const insc = await prisma.inscricao.findUnique({ where: { id: id.data } });
  if (!insc || insc.status === "DESLIGADA") return { erro: "Esta inscrição já está desligada." };
  await prisma.inscricao.update({ where: { id: insc.id }, data: { status: "DESLIGADA" } });
  await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", insc.id);
  atualizarTela(insc.pessoaId);
  return { sucesso: "Inscrição desligada." };
}

/** Decolagem: registra (ou limpa) a data em que também foi lançada no sistema da Gerando Falcões. */
export async function marcarGerandoFalcoes(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const insc = await prisma.inscricao.findUnique({
    where: { id: id.data },
    include: { programa: { select: { codigo: true } }, pessoa: { select: { identidadeGenero: true } } },
  });
  if (!insc || !ehDecolagem(insc.programa)) return { erro: "Este registro vale só para o programa Decolagem." };

  let data: Date | null = null;
  if (formData.get("desmarcar") !== "1") {
    // Desmarcar continua possível para corrigir; marcar, só para mulheres (#54).
    if (!lancaNaGerandoFalcoes(insc.pessoa.identidadeGenero)) return { erro: AVISO_SEM_GERANDO_FALCOES };
    const v = String(formData.get("data") ?? "");
    if (!dataValida(v)) return { erro: "Informe uma data válida (não pode ser futura)." };
    data = new Date(`${v}T12:00:00.000Z`); // meio-dia: o dia não muda ao exibir no fuso de São Paulo
  }
  await prisma.inscricao.update({ where: { id: insc.id }, data: { cadastradaGerandoFalcoesEm: data } });
  await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", insc.id);
  atualizarTela(insc.pessoaId);
  return { sucesso: data ? "Registrado na Gerando Falcões." : "Marcação removida." };
}

const NovaInscricaoSchema = z.object({
  pessoaId: Id,
  programa: z.string({ error: "Escolha o programa." }).min(1, { error: "Escolha o programa." }).max(64),
  ano: z.coerce.number().int().min(2020).max(2100, { error: "Ano inválido." }),
});

/**
 * Inscreve uma pessoa já cadastrada em um programa e ano, num passo só (#53): a inscrição nasce ativa ou,
 * se a equipe marcar, direto na lista de espera. No SCFV, só uma criança participante com os dados
 * completos (regra em `programa-scfv.ts`), e ativar pede o turno; nos demais, qualquer pessoa, sem regra.
 */
export async function criarInscricao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const r = NovaInscricaoSchema.safeParse({
    pessoaId: formData.get("pessoaId"),
    programa: formData.get("programa"),
    ano: formData.get("ano"),
  });
  if (!r.success) return { erro: r.error.issues[0].message };
  const { pessoaId, programa, ano } = r.data;
  const espera = formData.get("espera") === "1";

  const pessoa = await prisma.pessoa.findUnique({
    where: { id: pessoaId },
    select: {
      id: true,
      anonimizadaEm: true,
      responsavelId: true,
      escola: true,
      serie: true,
      periodoEscolar: true,
      turnoDesejado: true,
      nis: true,
      motivoProcura: true,
      motivoProcuraOutro: true,
      _count: { select: { criancas: true } },
    },
  });
  if (!pessoa) return { erro: "Cadastro não encontrado." };
  if (pessoa.anonimizadaEm) return { erro: "Este cadastro foi anonimizado." };
  // Inscrição nova só em programa ativo.
  const prog = await programaAtivo(programa);
  if (!prog) return { erro: "Escolha o programa." };
  if (ehScfv(prog)) {
    const bloqueio = bloqueioInscricaoScfv(pessoa, pessoa._count.criancas);
    if (bloqueio) return { erro: bloqueio };
  }
  // Lista de espera não tem turno: ele é escolhido ao ativar.
  let turno: Turno | null = null;
  if (!espera && usaTurno(prog)) {
    const t = TurnoSchema.safeParse(formData.get("turno"));
    if (!t.success) return { erro: t.error.issues[0].message };
    turno = t.data;
  }

  try {
    const nova = await prisma.inscricao.create({
      data: {
        pessoaId,
        programaId: programa,
        ano,
        turno,
        status: espera ? "LISTA_ESPERA" : "ATIVA",
        aprovadoPorId: espera ? null : usuario.id,
        aprovadoEm: espera ? null : new Date(),
      },
    });
    await registrarLog(usuario.id, espera ? "ALTERAR_INSCRICAO" : "APROVAR_INSCRICAO", "Inscricao", nova.id);
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { erro: "Esta pessoa já tem inscrição nesse programa e ano." };
    }
    console.error("Falha ao criar inscrição:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
  atualizarTela(pessoaId);
  if (pessoa.responsavelId) atualizarTela(pessoa.responsavelId);
  return { sucesso: espera ? "Inscrição feita na lista de espera." : "Inscrição feita: já está ativa." };
}

/** Revoga a autorização de uso de imagem vigente (o registro do aceite é mantido; grava `revogadoEm`). */
export async function revogarUsoImagem(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("pessoaId"));
  if (!id.success) return { erro: ERRO_GENERICO };

  const atual = await prisma.consentimento.findFirst({
    where: { pessoaId: id.data, tipo: "USO_IMAGEM" },
    orderBy: { aceitoEm: "desc" },
  });
  if (!atual || !atual.aceito || atual.revogadoEm) return { erro: "Não há autorização de imagem vigente." };

  await prisma.consentimento.update({ where: { id: atual.id }, data: { revogadoEm: new Date() } });
  await registrarLog(usuario.id, "REVOGAR_CONSENTIMENTO", "Consentimento", atual.id);
  atualizarTela(id.data);
  return { sucesso: "Autorização de imagem revogada." };
}

const ConcederSchema = z.object({
  pessoaId: Id,
  nomeResponsavel: z.string().trim().min(2, { error: "Informe o nome de quem está aceitando." }).max(120),
  confirmou: z.literal("1", { error: "Confirme que a pessoa aceitou o termo." }),
});

/**
 * Revoga o consentimento vigente de dados sensíveis. Na mesma transação apaga etnia, identidade de gênero,
 * saúde e deficiência (LGPD art. 8º, §5º). O registro do aceite anterior é mantido, com `revogadoEm`.
 */
export async function revogarDadosSensiveis(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("pessoaId"));
  if (!id.success) return { erro: ERRO_GENERICO };

  try {
    const r = await prisma.$transaction(async (tx) => {
      const pessoa = await tx.pessoa.findUnique({ where: { id: id.data }, select: { anonimizadaEm: true } });
      if (!pessoa || pessoa.anonimizadaEm) return { erro: "Cadastro não encontrado ou já anonimizado." };
      const atual = await tx.consentimento.findFirst({
        where: { pessoaId: id.data, tipo: "DADOS_SENSIVEIS" },
        orderBy: { aceitoEm: "desc" },
      });
      if (!atual || !atual.aceito || atual.revogadoEm) return { erro: "Não há consentimento de dados sensíveis vigente." };
      await tx.consentimento.update({ where: { id: atual.id }, data: { revogadoEm: new Date() } });
      await tx.pessoa.update({
        where: { id: id.data },
        data: {
          etnia: null,
          identidadeGenero: null,
          problemaSaude: null,
          problemaSaudeQual: null,
          deficiencia: null,
          deficienciaQual: null,
        },
      });
      // A condição de saúde das crianças (#49) depende do mesmo consentimento.
      await tx.pessoa.updateMany({
        where: { responsavelId: id.data },
        data: { condicaoSaude: null, condicaoSaudeQual: null },
      });
      return { consentimentoId: atual.id };
    });
    if ("erro" in r) return { erro: r.erro };
    await registrarLog(usuario.id, "REVOGAR_CONSENTIMENTO", "Consentimento", r.consentimentoId);
    atualizarTela(id.data);
    return { sucesso: "Consentimento revogado e dados sensíveis apagados da ficha." };
  } catch (e) {
    console.error("Falha ao revogar dados sensíveis:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
}

/** Registra um novo consentimento de dados sensíveis (versão atual do termo). Só vale se não houver um vigente. */
export async function concederDadosSensiveis(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const r = ConcederSchema.safeParse({
    pessoaId: formData.get("pessoaId"),
    nomeResponsavel: formData.get("nomeResponsavel"),
    confirmou: formData.get("confirmou"),
  });
  if (!r.success) return { erro: r.error.issues[0].message };

  try {
    const res = await prisma.$transaction(async (tx) => {
      const pessoa = await tx.pessoa.findUnique({ where: { id: r.data.pessoaId }, select: { anonimizadaEm: true } });
      if (!pessoa || pessoa.anonimizadaEm) return { erro: "Cadastro não encontrado ou já anonimizado." };
      const atual = await tx.consentimento.findFirst({
        where: { pessoaId: r.data.pessoaId, tipo: "DADOS_SENSIVEIS" },
        orderBy: { aceitoEm: "desc" },
      });
      if (atual?.aceito && !atual.revogadoEm) return { erro: "Já existe um consentimento de dados sensíveis vigente." };
      const novo = await tx.consentimento.create({
        data: {
          pessoaId: r.data.pessoaId,
          tipo: "DADOS_SENSIVEIS",
          aceito: true,
          versaoTermo: VERSAO_TERMOS,
          nomeResponsavel: r.data.nomeResponsavel,
        },
      });
      return { consentimentoId: novo.id };
    });
    if ("erro" in res) return { erro: res.erro };
    await registrarLog(usuario.id, "CONCEDER_CONSENTIMENTO", "Consentimento", res.consentimentoId);
    atualizarTela(r.data.pessoaId);
    return { sucesso: "Consentimento registrado. Os dados sensíveis já podem ser preenchidos na edição da ficha." };
  } catch (e) {
    console.error("Falha ao registrar consentimento de dados sensíveis:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
}
