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
  type TipoConsentimento,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { cpfValido, dataValida, ETAPA_DO_CAMPO, MAX_MEMBROS, MENSAGEM_CEP_OBRIGATORIO, parseMoeda } from "@/lib/cadastro";
import { mascaraCep, mascaraCpf, mascaraTelefone, soDigitos } from "@/lib/mascaras";
import { ehScfv } from "@/lib/programa-scfv";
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
  | { erro?: string; etapa?: number; sucesso?: { nome: string } }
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

const dataOpcional = z.string().transform((v, ctx) => {
  if (v === "") return null;
  if (!dataValida(v)) {
    ctx.addIssue({ code: "custom", message: "Data inválida." });
    return z.NEVER;
  }
  return new Date(`${v}T00:00:00.000Z`);
});

function lista(rotulos: Record<string, string>) {
  return z.array(z.enum(Object.keys(rotulos) as [string, ...string[]], INVALIDO)).max(20);
}

const telefone = z
  .string()
  .refine((v) => [10, 11].includes(soDigitos(v).length), {
    error: "Informe o telefone com DDD, ex.: (11) 91234-5678.",
  })
  .transform(mascaraTelefone);

const MembroSchema = z.object({
  nome: z.string().trim().min(2, { error: "informe o nome." }).max(120),
  parentesco: z.string().trim().min(2, { error: "informe o parentesco." }).max(60),
  dataNascimento: dataOpcional,
  trabalha: triestado,
  renda: dinheiro,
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
  cpf: z
    .string()
    .trim()
    .refine((v) => v === "" || cpfValido(v), { error: "O CPF informado não é válido." })
    .transform((v) => (v === "" ? null : mascaraCpf(v))),
  cidadeNascimento: texto(80),
  identidadeGenero: opcional(IdentidadeGenero),
  etnia: opcional(Etnia),
  trabalha: triestado,
  ocupacao: texto(120),
  escola: texto(120),
  serie: texto(40),
  periodoEscolar: opcional(PeriodoEscolar),

  membros: z.array(MembroSchema).max(MAX_MEMBROS, { error: `Informe no máximo ${MAX_MEMBROS} pessoas.` }),
  redeApoio: lista(ROTULO_REDE_APOIO),
  redeApoioOutros: texto(120),

  crasReferencia: texto(120),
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
  gruposParticipa: lista(ROTULO_GRUPO),
  gruposOutros: texto(120),
  problemaSaude: triestado,
  problemaSaudeQual: texto(300),
  deficiencia: triestado,
  deficienciaQual: texto(300),
  ubsReferencia: texto(120),

  aceiteCondicionalidades: z.literal(true, {
    error: "Para continuar, é preciso aceitar o termo de condicionalidades.",
  }),
  consentimentoDadosSensiveis: z.enum(["SIM", "NAO"], {
    error: "Escolha se aceita ou não o registro dos dados sensíveis.",
  }),
  autorizacaoImagem: z.enum(["SIM", "NAO"], { error: "Escolha se autoriza ou não o uso de imagem." }),
  nomeResponsavel: z
    .string()
    .trim()
    .min(2, { error: "Informe o nome de quem está aceitando os termos." })
    .max(120),
});

export type CadastroValidado = z.output<typeof CadastroSchema>;

/** Campos que só valem se a pessoa respondeu "sim" / marcou "outros" (o resto é descartado). */
function limparDependentes(d: CadastroValidado, scfv: boolean): CadastroValidado {
  const out = { ...d };
  if (out.trabalha !== true) out.ocupacao = null;
  if (!scfv) {
    out.escola = null;
    out.serie = null;
    out.periodoEscolar = null;
  }
  if (!out.redeApoio.includes("OUTROS")) out.redeApoioOutros = null;
  if (out.recebeBeneficio !== true) out.beneficios = [];
  if (!out.beneficios.includes("OUTROS")) out.beneficiosOutros = null;
  if (out.moradia !== "OUTRO") out.moradiaOutro = null;
  if (!out.gruposParticipa.includes("OUTROS")) out.gruposOutros = null;
  if (out.problemaSaude !== true) out.problemaSaudeQual = null;
  if (out.deficiencia !== true) out.deficienciaQual = null;
  // Sem consentimento (LGPD art. 11), os dados sensíveis não são guardados.
  if (out.consentimentoDadosSensiveis !== "SIM") {
    out.etnia = null;
    out.identidadeGenero = null;
    out.problemaSaude = null;
    out.problemaSaudeQual = null;
    out.deficiencia = null;
    out.deficienciaQual = null;
  }
  return out;
}

export type ResultadoValidacao =
  | { ok: true; dados: CadastroValidado }
  | { ok: false; erro: string; etapa: number };

/** Lê o JSON enviado pelo formulário e valida. Em caso de erro, informa a mensagem e a etapa do campo. */
export function validarCadastro(
  json: FormDataEntryValue | null,
  /** Programa da inscrição: no SCFV valem escola, série e período escolar (ver `programa-scfv.ts`). */
  programa: { codigo: string | null },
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
      erro = `Pessoa ${issue.path[1] + 1}: ${erro.charAt(0).toLowerCase()}${erro.slice(1)}`;
    }
    return { ok: false, erro, etapa: ETAPA_DO_CAMPO[campo] ?? 1 };
  }
  return { ok: true, dados: limparDependentes(r.data, ehScfv(programa)) };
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

/** Cria a pessoa, os membros da família e a inscrição pré-inscrita. Deve rodar dentro de uma transação. */
export async function criarPessoaComInscricao(
  tx: Prisma.TransactionClient,
  dados: CadastroValidado,
  programaId: string,
  origem: "CONVITE" | "PAINEL",
): Promise<string> {
  const {
    membros,
    aceiteCondicionalidades,
    consentimentoDadosSensiveis,
    autorizacaoImagem,
    nomeResponsavel,
    ...pessoa
  } = dados;
  void aceiteCondicionalidades; // sempre true aqui: a validação exige o aceite
  const consentimento = (tipo: TipoConsentimento, aceito: boolean) => ({
    tipo,
    aceito,
    versaoTermo: VERSAO_TERMOS,
    nomeResponsavel,
  });
  const criada = await tx.pessoa.create({
    data: {
      ...pessoa,
      origemCadastro: origem,
      membrosFamilia: { create: membros },
      consentimentos: {
        create: [
          consentimento("CONDICIONALIDADES", true),
          consentimento("DADOS_SENSIVEIS", consentimentoDadosSensiveis === "SIM"),
          consentimento("USO_IMAGEM", autorizacaoImagem === "SIM"),
        ],
      },
    },
    select: { id: true },
  });
  await tx.inscricao.create({
    data: {
      pessoaId: criada.id,
      programaId,
      ano: new Date().getFullYear(),
      status: "PRE_INSCRITA",
    },
  });
  return criada.id;
}

/** Atualiza a ficha (sem mexer em consentimentos nem inscrições). Deve rodar dentro de uma transação. */
export async function atualizarPessoa(tx: Prisma.TransactionClient, id: string, dados: CadastroValidado) {
  const {
    membros,
    aceiteCondicionalidades,
    consentimentoDadosSensiveis,
    autorizacaoImagem,
    nomeResponsavel,
    ...pessoa
  } = dados;
  void aceiteCondicionalidades;
  void consentimentoDadosSensiveis;
  void autorizacaoImagem;
  void nomeResponsavel;
  await tx.pessoa.update({ where: { id }, data: pessoa });
  await tx.membroFamiliar.deleteMany({ where: { pessoaId: id } });
  await tx.membroFamiliar.createMany({ data: membros.map((m) => ({ ...m, pessoaId: id })) });
}
