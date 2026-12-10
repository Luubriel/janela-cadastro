import "server-only";
import * as z from "zod";
import {
  Escolaridade,
  EstadoCivil,
  Etnia,
  IdentidadeGenero,
  Moradia,
  PeriodoEscolar,
  SimNao,
  Turno,
  type TipoConsentimento,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import {
  cpfValido,
  dataValida,
  ETAPA_DO_CAMPO,
  MAX_MEMBROS,
  MENSAGEM_CEP_OBRIGATORIO,
  MENSAGEM_NIS_INVALIDO,
  nisValido,
  parseMoeda,
} from "@/lib/cadastro";
import { mascaraCep, mascaraCpf, mascaraNis, mascaraTelefone, soDigitos } from "@/lib/mascaras";
import { MOTIVOS_PROCURA_SCFV } from "@/lib/programa-scfv";
import {
  ROTULO_BENEFICIO,
  ROTULO_GRUPO,
  ROTULO_INSTALACAO,
  ROTULO_REDE_APOIO,
  ROTULO_TRANSPORTE,
} from "@/lib/rotulos";
import { prisma } from "@/lib/prisma";
import { VERSAO_TERMOS } from "@/lib/termos";

// Validação da ficha no servidor. Nada que veio do navegador é confiado.

export type EstadoCadastro =
  | { erro?: string; etapa?: number; sucesso?: { nome: string; id?: string } }
  | undefined;

const INVALIDO = { error: "Valor inválido." };

const texto = (max = 120) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use no máximo ${max} caracteres.` })
    .transform((v) => (v === "" ? null : v));

function opcional<T extends Record<string, string>>(valores: T) {
  return z.union([z.enum(valores, INVALIDO), z.literal("")]).transform((v) => (v === "" ? null : v));
}

const triestado = z
  .enum(["", "SIM", "NAO"], INVALIDO)
  .transform((v) => (v === "" ? null : v === "SIM"));

const dinheiro = z.string().transform((v, ctx) => {
  const r = parseMoeda(v);
  if (r === null) {
    ctx.addIssue({ code: "custom", message: "Valor em reais inválido. Use números, ex.: 1500,00." });
    return z.NEVER;
  }
  return r === "" ? null : r;
});

const nascimentoObrigatorio = z.string().transform((v, ctx) => {
  if (v === "") {
    ctx.addIssue({ code: "custom", message: "informe a data de nascimento." });
    return z.NEVER;
  }
  if (!dataValida(v)) {
    ctx.addIssue({ code: "custom", message: "data de nascimento inválida." });
    return z.NEVER;
  }
  return new Date(`${v}T00:00:00.000Z`);
});

/** NIS opcional: "" vira null; se vier, precisa ser válido. */
const nisOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || nisValido(v), { error: MENSAGEM_NIS_INVALIDO })
  .transform((v) => (v === "" ? null : mascaraNis(v)));

function lista(rotulos: Record<string, string>) {
  return z.array(z.enum(Object.keys(rotulos) as [string, ...string[]], INVALIDO)).max(20);
}

const telefone = z
  .string()
  .refine((v) => [10, 11].includes(soDigitos(v).length), {
    error: "Informe o telefone com DDD, ex.: (11) 91234-5678.",
  })
  .transform(mascaraTelefone);

/**
 * Pessoa da composição familiar. Se `participa` (criança que vai participar das atividades), os dados
 * da criança são obrigatórios; senão, são descartados. As mensagens começam em minúscula: o nome da
 * pessoa é acrescentado na frente em `validarCadastro`.
 */
const MembroSchema = z
  .object({
    nome: z.string().trim().min(2, { error: "informe o nome." }).max(120),
    parentesco: z.string().trim().min(2, { error: "informe o parentesco." }).max(60),
    dataNascimento: nascimentoObrigatorio,
    trabalha: triestado,
    participa: z.boolean().optional().default(false),
    criancaId: z.string().max(64).optional().default(""),
    escola: texto(120).prefault(""),
    serie: texto(40).prefault(""),
    periodoEscolar: opcional(PeriodoEscolar).prefault(""),
    turnoDesejado: opcional(Turno).prefault(""),
    nis: nisOpcional.prefault(""),
    condicaoSaude: triestado.prefault(""),
    condicaoSaudeQual: texto(300).prefault(""),
    motivoProcura: lista(MOTIVOS_PROCURA_SCFV).optional().default([]),
    motivoProcuraOutro: texto(200).prefault(""),
  })
  .superRefine((m, ctx) => {
    if (!m.participa) return;
    const falta = (campo: string, message: string) => ctx.addIssue({ code: "custom", path: [campo], message });
    if (!m.escola) falta("escola", "informe a escola da criança.");
    if (!m.serie) falta("serie", "informe a série/ano.");
    if (!m.periodoEscolar) falta("periodoEscolar", "informe o turno/horário da escola.");
    if (!m.turnoDesejado) falta("turnoDesejado", "escolha o turno desejado na ONG (manhã ou tarde).");
    if (m.condicaoSaude === true && !m.condicaoSaudeQual) {
      falta("condicaoSaudeQual", "diga qual é a condição de saúde ou alergia.");
    }
    if (m.motivoProcura.length === 0) falta("motivoProcura", "marque o motivo da procura.");
    else if (m.motivoProcura.includes("OUTROS") && !m.motivoProcuraOutro) {
      falta("motivoProcuraOutro", "descreva o outro motivo da procura.");
    }
  })
  .transform((m) => {
    const { participa, criancaId, ...resto } = m;
    const membro = { nome: resto.nome, parentesco: resto.parentesco, dataNascimento: resto.dataNascimento, trabalha: resto.trabalha };
    if (!participa) return { ...membro, crianca: null };
    return {
      ...membro,
      crianca: {
        id: criancaId || null,
        escola: resto.escola,
        serie: resto.serie,
        periodoEscolar: resto.periodoEscolar,
        turnoDesejado: resto.turnoDesejado,
        nis: resto.nis,
        condicaoSaude: resto.condicaoSaude,
        condicaoSaudeQual: resto.condicaoSaude === true ? resto.condicaoSaudeQual : null,
        motivoProcura: resto.motivoProcura,
        motivoProcuraOutro: resto.motivoProcura.includes("OUTROS") ? resto.motivoProcuraOutro : null,
      },
    };
  });

const CadastroSchema = z.object({
  nomeCompleto: z.string().trim().min(2, { error: "Informe o nome completo." }).max(120),
  nomeSocial: texto(120),
  cep: z
    .string()
    .refine((v) => v.trim() !== "", { error: MENSAGEM_CEP_OBRIGATORIO })
    .refine((v) => v.trim() === "" || soDigitos(v).length === 8, { error: "O CEP deve ter 8 dígitos, ex.: 01234-567." })
    .transform(mascaraCep),
  logradouro: texto(160),
  numero: texto(20),
  complemento: texto(80),
  bairro: texto(80),
  cidade: texto(80),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^[A-Z]{2}$/.test(v), { error: "UF inválida." })
    .transform((v) => (v === "" ? null : v)),
  telefonePrincipal: telefone,
  principalWhatsapp: z.enum(["SIM", "NAO"], INVALIDO).transform((v) => v === "SIM"),
  telefoneSecundario: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || [10, 11].includes(soDigitos(v).length), {
      error: "O telefone secundário precisa ter DDD.",
    })
    .transform((v) => (v === null ? null : mascaraTelefone(v))),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || z.email().safeParse(v).success, { error: "Informe um e-mail válido." })
    .transform((v) => (v === "" ? null : v)),
  dataNascimento: z
    .string()
    .refine(dataValida, { error: "A data de nascimento é inválida." })
    .transform((v) => new Date(`${v}T00:00:00.000Z`)),
  escolaridade: opcional(Escolaridade),
  estadoCivil: opcional(EstadoCivil),
  rg: texto(30),
  // CPF obrigatório para o responsável (#44). No convite, um CPF que já existe é descartado (ver a action).
  cpf: z
    .string()
    .trim()
    .refine((v) => v !== "", { error: "Informe o CPF do(a) responsável." })
    .refine((v) => v === "" || cpfValido(v), { error: "O CPF informado não é válido." })
    .transform((v): string | null => mascaraCpf(v)),
  nis: nisOpcional,
  cidadeNascimento: texto(80),
  identidadeGenero: opcional(IdentidadeGenero),
  etnia: opcional(Etnia),
  trabalha: triestado,
  ocupacao: texto(120),

  membros: z.array(MembroSchema).max(MAX_MEMBROS, { error: `Informe no máximo ${MAX_MEMBROS} pessoas.` }),
  redeApoio: lista(ROTULO_REDE_APOIO),
  redeApoioOutros: texto(120),
  gruposParticipa: lista(ROTULO_GRUPO),
  gruposOutros: texto(120),

  // CRAS e UBS obrigatórios (#44): lista mantida pelo Admin ou texto livre.
  crasReferencia: z
    .string()
    .trim()
    .min(1, { error: "Informe o CRAS de referência (escolha da lista ou digite o nome)." })
    .max(120, { error: "Use no máximo 120 caracteres." }),
  recebeBeneficio: triestado,
  beneficios: lista(ROTULO_BENEFICIO),
  beneficiosOutros: texto(120),
  rendaFamiliarTotal: dinheiro,
  moradia: opcional(Moradia),
  moradiaOutro: texto(120),
  instalacoes: lista(ROTULO_INSTALACAO),
  meioTransporte: lista(ROTULO_TRANSPORTE),
  despesasMensais: dinheiro,

  docCertidaoNascimento: opcional(SimNao),
  docIdentidadeFoto: opcional(SimNao),
  docCpf: opcional(SimNao),
  docCtps: opcional(SimNao),
  docTituloEleitor: opcional(SimNao),
  docAlistamentoMilitar: opcional(SimNao),
  docCartaoSus: opcional(SimNao),

  lazer: texto(300),
  problemaSaude: triestado,
  problemaSaudeQual: texto(300),
  deficiencia: triestado,
  deficienciaQual: texto(300),
  ubsReferencia: z
    .string()
    .trim()
    .min(1, { error: "Informe a UBS de referência (escolha da lista ou digite o nome)." })
    .max(120, { error: "Use no máximo 120 caracteres." }),

  aceiteCondicionalidades: z.literal(true, {
    error: "Para continuar, é preciso aceitar o termo de condicionalidades.",
  }),
  consentimentoDadosSensiveis: z.enum(["SIM", "NAO"], {
    error: "Escolha se aceita ou não o registro dos dados sensíveis.",
  }),
  autorizacaoImagem: z.enum(["SIM", "NAO"], { error: "Responda se autoriza ou não o uso de imagem." }),
  nomeResponsavel: z
    .string()
    .trim()
    .min(2, { error: "Informe o nome de quem está aceitando os termos." })
    .max(120),
});

export type CadastroValidado = z.output<typeof CadastroSchema>;

/** Campos que só valem se a pessoa respondeu "sim" / marcou "outros" (o resto é descartado). */
function limparDependentes(d: CadastroValidado): CadastroValidado {
  const out = { ...d };
  if (out.trabalha !== true) out.ocupacao = null;
  if (!out.redeApoio.includes("OUTROS")) out.redeApoioOutros = null;
  if (out.recebeBeneficio !== true) out.beneficios = [];
  if (!out.beneficios.includes("OUTROS")) out.beneficiosOutros = null;
  if (out.moradia !== "OUTRO") out.moradiaOutro = null;
  if (!out.gruposParticipa.includes("OUTROS")) out.gruposOutros = null;
  if (out.problemaSaude !== true) out.problemaSaudeQual = null;
  if (out.deficiencia !== true) out.deficienciaQual = null;
  // Sem consentimento (LGPD art. 11), os dados sensíveis não são guardados.
  return out.consentimentoDadosSensiveis === "SIM" ? out : semDadosSensiveis(out);
}

/** A ficha sem os dados sensíveis do responsável e sem a condição de saúde das crianças. */
export function semDadosSensiveis(d: CadastroValidado): CadastroValidado {
  return {
    ...d,
    etnia: null,
    identidadeGenero: null,
    problemaSaude: null,
    problemaSaudeQual: null,
    deficiencia: null,
    deficienciaQual: null,
    membros: d.membros.map((m) =>
      m.crianca ? { ...m, crianca: { ...m.crianca, condicaoSaude: null, condicaoSaudeQual: null } } : m,
    ),
  };
}

export type ResultadoValidacao =
  | { ok: true; dados: CadastroValidado }
  | { ok: false; erro: string; etapa: number };

/** Lê o JSON enviado pelo formulário e valida. Em caso de erro, informa a mensagem e a etapa do campo. */
export function validarCadastro(
  json: FormDataEntryValue | null,
  /** Edição de ficha: os termos não vêm do navegador; vale o consentimento de dados sensíveis já gravado. */
  edicao?: { dadosSensiveis: boolean },
): ResultadoValidacao {
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(json ?? ""));
  } catch {
    return { ok: false, erro: "Não foi possível ler o formulário. Recarregue a página e tente de novo.", etapa: 1 };
  }
  if (typeof bruto !== "object" || bruto === null) {
    return { ok: false, erro: "Formulário inválido.", etapa: 1 };
  }

  const obj = bruto as Record<string, unknown>;
  if (edicao) {
    obj.aceiteCondicionalidades = true;
    obj.consentimentoDadosSensiveis = edicao.dadosSensiveis ? "SIM" : "NAO";
    obj.autorizacaoImagem = "NAO";
    obj.nomeResponsavel = "edição";
  }

  // Linhas de família totalmente em branco são ignoradas.
  if (Array.isArray(obj.membros)) {
    obj.membros = obj.membros.filter(
      (m) => m && typeof m === "object" && Object.values(m).some((v) => String(v ?? "").trim() !== ""),
    );
  }

  const r = CadastroSchema.safeParse(obj);
  if (!r.success) {
    const issue = r.error.issues[0];
    const campo = String(issue?.path[0] ?? "");
    let erro = issue?.message ?? "Dados inválidos.";
    if (campo === "membros" && typeof issue?.path[1] === "number") {
      const membro = (obj.membros as Record<string, unknown>[])[issue.path[1]];
      const nome = typeof membro?.nome === "string" && membro.nome.trim() ? membro.nome.trim() : `Pessoa ${issue.path[1] + 1}`;
      erro = `${nome}: ${erro.charAt(0).toLowerCase()}${erro.slice(1)}`;
    }
    return { ok: false, erro, etapa: ETAPA_DO_CAMPO[campo] ?? 1 };
  }
  return { ok: true, dados: limparDependentes(r.data) };
}

/** Já existe uma pessoa com este CPF? (A mensagem ao usuário não revela nenhum dado dela.) */
export async function cpfJaCadastrado(cpf: string | null) {
  if (!cpf) return false;
  return (await prisma.pessoa.findUnique({ where: { cpf }, select: { id: true } })) !== null;
}

export const MENSAGEM_CPF_DUPLICADO = "Já existe um cadastro com este CPF. Fale com a equipe.";

export function erroDeCpfDuplicado(e: unknown) {
  const err = e as { code?: string; meta?: { target?: unknown } };
  return err?.code === "P2002" && JSON.stringify(err.meta ?? {}).includes("cpf");
}

type MembroValidado = CadastroValidado["membros"][number];

/** Dados da Pessoa da criança participante (o resto da ficha é do responsável). */
function dadosCrianca(m: MembroValidado, origem: "CONVITE" | "PAINEL") {
  const c = m.crianca!;
  return {
    nomeCompleto: m.nome,
    dataNascimento: m.dataNascimento,
    telefonePrincipal: "", // obrigatório no banco; o contato é o do responsável
    escola: c.escola,
    serie: c.serie,
    periodoEscolar: c.periodoEscolar,
    turnoDesejado: c.turnoDesejado,
    nis: c.nis,
    condicaoSaude: c.condicaoSaude,
    condicaoSaudeQual: c.condicaoSaudeQual,
    motivoProcura: c.motivoProcura,
    motivoProcuraOutro: c.motivoProcuraOutro,
    origemCadastro: origem,
  };
}

/** Separa a ficha do responsável dos termos e da composição familiar. */
function separar(dados: CadastroValidado) {
  const {
    membros,
    aceiteCondicionalidades,
    consentimentoDadosSensiveis,
    autorizacaoImagem,
    nomeResponsavel,
    ...pessoa
  } = dados;
  void aceiteCondicionalidades; // sempre true aqui: a validação exige o aceite
  return { membros, termos: { consentimentoDadosSensiveis, autorizacaoImagem, nomeResponsavel }, pessoa };
}

/**
 * Cria o responsável, a composição familiar e uma Pessoa simples para cada criança participante, sem
 * inscrição em programa: o colaborador inscreve na ficha (#44). Deve rodar dentro de uma transação.
 * Os termos (inclusive a autorização de imagem) ficam no responsável e valem para as crianças.
 */
export async function criarResponsavelComCriancas(
  tx: Prisma.TransactionClient,
  dados: CadastroValidado,
  origem: "CONVITE" | "PAINEL",
): Promise<string> {
  const { membros, termos, pessoa } = separar(dados);
  const consentimento = (tipo: TipoConsentimento, aceito: boolean) => ({
    tipo,
    aceito,
    versaoTermo: VERSAO_TERMOS,
    nomeResponsavel: termos.nomeResponsavel,
  });
  const criada = await tx.pessoa.create({
    data: {
      ...pessoa,
      origemCadastro: origem,
      consentimentos: {
        create: [
          consentimento("CONDICIONALIDADES", true),
          consentimento("DADOS_SENSIVEIS", termos.consentimentoDadosSensiveis === "SIM"),
          consentimento("USO_IMAGEM", termos.autorizacaoImagem === "SIM"),
        ],
      },
    },
    select: { id: true },
  });
  await gravarComposicao(tx, criada.id, membros, origem, new Map());
  return criada.id;
}

/** Erro de edição que volta para a pessoa como mensagem (na etapa da composição familiar). */
export class ErroComposicao extends Error {}

/** Grava as linhas da composição familiar, criando ou atualizando a Pessoa de cada criança participante. */
async function gravarComposicao(
  tx: Prisma.TransactionClient,
  responsavelId: string,
  membros: MembroValidado[],
  origem: "CONVITE" | "PAINEL",
  /** Crianças já gravadas deste responsável (edição): id -> existe. Ids de fora são ignorados. */
  existentes: Map<string, true>,
) {
  const usados = new Set<string>();
  for (const m of membros) {
    let criancaId: string | null = null;
    if (m.crianca) {
      // Só aceita o id de uma criança deste responsável, e uma vez só.
      const id = m.crianca.id && existentes.has(m.crianca.id) && !usados.has(m.crianca.id) ? m.crianca.id : null;
      if (id) usados.add(id);
      const { origemCadastro, ...dados } = dadosCrianca(m, origem);
      if (id) {
        await tx.pessoa.update({ where: { id }, data: dados });
        criancaId = id;
      } else {
        criancaId = (
          await tx.pessoa.create({ data: { ...dados, origemCadastro, responsavelId }, select: { id: true } })
        ).id;
      }
    }
    await tx.membroFamiliar.create({
      data: {
        pessoaId: responsavelId,
        nome: m.nome,
        parentesco: m.parentesco,
        dataNascimento: m.dataNascimento,
        trabalha: m.trabalha,
        criancaId,
      },
    });
  }
}

/**
 * Atualiza a ficha do responsável e a composição familiar (sem mexer em consentimentos nem inscrições).
 * Criança desmarcada (ou removida) sem inscrição é apagada; com inscrição, a edição é recusada.
 * Deve rodar dentro de uma transação.
 */
export async function atualizarPessoa(tx: Prisma.TransactionClient, id: string, dados: CadastroValidado) {
  const { membros, pessoa } = separar(dados);
  await tx.pessoa.update({ where: { id }, data: pessoa });

  const atuais = await tx.pessoa.findMany({
    where: { responsavelId: id },
    select: { id: true, nomeCompleto: true, _count: { select: { inscricoes: true } } },
  });
  const mantidas = new Set(membros.flatMap((m) => (m.crianca?.id ? [m.crianca.id] : [])));
  const saindo = atuais.filter((c) => !mantidas.has(c.id));
  const comInscricao = saindo.find((c) => c._count.inscricoes > 0);
  if (comInscricao) {
    throw new ErroComposicao(
      `${comInscricao.nomeCompleto} tem inscrição em programa e continua como criança participante. Para tirá-la, desligue a inscrição e peça ao administrador para excluir o cadastro da criança.`,
    );
  }

  await tx.membroFamiliar.deleteMany({ where: { pessoaId: id } });
  if (saindo.length > 0) await tx.pessoa.deleteMany({ where: { id: { in: saindo.map((c) => c.id) } } });
  const existentes = new Map(atuais.filter((c) => mantidas.has(c.id)).map((c) => [c.id, true as const]));
  await gravarComposicao(tx, id, membros, "PAINEL", existentes);
}
