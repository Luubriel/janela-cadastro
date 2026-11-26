"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { Programa, Turno } from "@/generated/prisma/enums";
import { registrarLog } from "@/lib/auditoria";
import { dataValida } from "@/lib/cadastro";
import { exigirUsuario } from "@/lib/dal";
import { erroParaLog } from "@/lib/erro-log";
import { foraDaFaixaFamilias, hojeSaoPaulo, idadeNaData, isoDeDataUtc, mensagemForaDaFaixa } from "@/lib/faixa-etaria";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA, ROTULO_TURNO } from "@/lib/rotulos";
import { VERSAO_TERMOS } from "@/lib/termos";
import { travarVagas, vagasRestantes } from "@/lib/vagas";

export type EstadoAcao = { erro?: string; sucesso?: string } | undefined;

const ERRO_GENERICO = "Não foi possível concluir agora. Tente de novo em instantes.";
const Id = z.string().min(1).max(64);
const TurnoSchema = z.enum(Turno, { error: "Escolha o turno (manhã ou tarde)." });

function atualizarTela(pessoaId: string) {
  revalidatePath(`/painel/cadastros/${pessoaId}`);
  revalidatePath("/painel/cadastros");
  revalidatePath("/painel");
}

/** Aprova uma pré-inscrição (ou tira da lista de espera / reativa) e ativa, respeitando as vagas do turno. */
export async function ativarInscricao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const reativando = formData.get("reativar") === "1";

  try {
    const r = await prisma.$transaction(async (tx) => {
      const insc = await tx.inscricao.findUnique({ where: { id: id.data } });
      if (!insc) return { erro: "Inscrição não encontrada." };
      if (insc.status === "ATIVA") return { erro: "Esta inscrição já está ativa." };

      let turno: Turno | null = null;
      if (insc.programa === "FAMILIAS") {
        const t = TurnoSchema.safeParse(formData.get("turno"));
        if (!t.success) return { erro: t.error.issues[0].message };
        turno = t.data;
        // Data de referência: a da aprovação (hoje). TODO(#1): exceção justificada do técnico, se a ONG quiser.
        const pessoa = await tx.pessoa.findUnique({ where: { id: insc.pessoaId }, select: { dataNascimento: true } });
        if (!pessoa) return { erro: "Cadastro não encontrado." };
        const nasc = isoDeDataUtc(pessoa.dataNascimento);
        const hoje = hojeSaoPaulo();
        if (foraDaFaixaFamilias(nasc, hoje)) {
          return { erro: `${mensagemForaDaFaixa(idadeNaData(nasc, hoje))} Confira a data de nascimento na ficha antes de aprovar.` };
        }
      }

      // Limite configurado em Configurações > Vagas (sem limite cadastrado = sem trava).
      await travarVagas(tx, insc.programa, insc.ano, turno);
      const restantes = await vagasRestantes(tx, insc.programa, insc.ano, turno);
      if (restantes !== null && restantes <= 0) {
        return {
          erro: turno
            ? `O turno da ${ROTULO_TURNO[turno].toLowerCase()} está cheio. Escolha o outro turno ou coloque em lista de espera.`
            : `As vagas de ${ROTULO_PROGRAMA[insc.programa]} em ${insc.ano} estão esgotadas. Coloque em lista de espera.`,
        };
      }

      await tx.inscricao.update({
        where: { id: insc.id },
        data: { status: "ATIVA", turno, aprovadoPorId: usuario.id, aprovadoEm: new Date() },
      });
      return { pessoaId: insc.pessoaId };
    });
    if ("erro" in r) return { erro: r.erro };
    await registrarLog(usuario.id, reativando ? "ALTERAR_INSCRICAO" : "APROVAR_INSCRICAO", "Inscricao", id.data);
    atualizarTela(r.pessoaId);
    return { sucesso: reativando ? "Inscrição reativada." : "Inscrição aprovada." };
  } catch (e) {
    console.error("Falha ao ativar inscrição:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
}

/** Coloca a inscrição em lista de espera (por exemplo, quando o turno está cheio). */
export async function colocarEmListaEspera(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const insc = await prisma.inscricao.findUnique({ where: { id: id.data } });
  if (!insc || insc.status === "DESLIGADA" || insc.status === "LISTA_ESPERA") {
    return { erro: "Não é possível colocar esta inscrição em lista de espera." };
  }
  await prisma.inscricao.update({
    where: { id: insc.id },
    data: { status: "LISTA_ESPERA", turno: null, aprovadoPorId: null, aprovadoEm: null },
  });
  await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", insc.id);
  atualizarTela(insc.pessoaId);
  return { sucesso: "Inscrição colocada em lista de espera." };
}

/** Troca o turno de uma inscrição ativa em Famílias, respeitando as vagas do novo turno. */
export async function trocarTurno(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  const t = TurnoSchema.safeParse(formData.get("turno"));
  if (!id.success) return { erro: ERRO_GENERICO };
  if (!t.success) return { erro: t.error.issues[0].message };

  try {
    const r = await prisma.$transaction(async (tx) => {
      const insc = await tx.inscricao.findUnique({ where: { id: id.data } });
      if (!insc || insc.programa !== "FAMILIAS" || insc.status !== "ATIVA") {
        return { erro: "Só é possível trocar o turno de uma inscrição ativa em Famílias." };
      }
      if (insc.turno === t.data) return { erro: "A criança já está neste turno." };
      await travarVagas(tx, insc.programa, insc.ano, t.data);
      const restantes = await vagasRestantes(tx, insc.programa, insc.ano, t.data, insc.id);
      if (restantes !== null && restantes <= 0) {
        return { erro: `O turno da ${ROTULO_TURNO[t.data].toLowerCase()} está cheio.` };
      }
      await tx.inscricao.update({ where: { id: insc.id }, data: { turno: t.data } });
      return { pessoaId: insc.pessoaId };
    });
    if ("erro" in r) return { erro: r.erro };
    await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", id.data);
    atualizarTela(r.pessoaId);
    return { sucesso: "Turno alterado." };
  } catch (e) {
    console.error("Falha ao trocar turno:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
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

/** Mulheres: registra (ou limpa) a data em que também foi lançada no sistema da Gerando Falcões. */
export async function marcarGerandoFalcoes(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const id = Id.safeParse(formData.get("inscricaoId"));
  if (!id.success) return { erro: ERRO_GENERICO };
  const insc = await prisma.inscricao.findUnique({ where: { id: id.data } });
  if (!insc || insc.programa !== "MULHERES") return { erro: "Este registro vale só para o programa Mulheres." };

  let data: Date | null = null;
  if (formData.get("desmarcar") !== "1") {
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
  programa: z.enum(Programa, { error: "Escolha o programa." }),
  ano: z.coerce.number().int().min(2020).max(2100, { error: "Ano inválido." }),
});

/** Inscreve uma pessoa já cadastrada em outro programa ou ano. */
export async function criarInscricao(_e: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await exigirUsuario();
  const r = NovaInscricaoSchema.safeParse({
    pessoaId: formData.get("pessoaId"),
    programa: formData.get("programa"),
    ano: formData.get("ano"),
  });
  if (!r.success) return { erro: r.error.issues[0].message };
  const { pessoaId, programa, ano } = r.data;

  const pessoa = await prisma.pessoa.findUnique({ where: { id: pessoaId }, select: { id: true } });
  if (!pessoa) return { erro: "Cadastro não encontrado." };

  try {
    const nova = await prisma.inscricao.create({ data: { pessoaId, programa, ano, status: "PRE_INSCRITA" } });
    await registrarLog(usuario.id, "ALTERAR_INSCRICAO", "Inscricao", nova.id);
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { erro: "Esta pessoa já tem inscrição nesse programa e ano." };
    }
    console.error("Falha ao criar inscrição:", erroParaLog(e));
    return { erro: ERRO_GENERICO };
  }
  atualizarTela(pessoaId);
  return { sucesso: "Inscrição criada como pré-inscrita." };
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
  const usuario = await exigirUsuario(["ADMIN", "TECNICO"]);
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
  const usuario = await exigirUsuario(["ADMIN", "TECNICO"]);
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
