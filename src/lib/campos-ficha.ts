// Campos da ficha de cadastro: rótulos e seções usados no formulário (`formulario-cadastro.tsx`), na
// ficha impressa e na ficha em branco (#21). Mudou um rótulo ou um campo? Mude aqui, e as três telas
// acompanham. As opções de cada escolha vêm de `rotulos.ts` e `programa-scfv.ts`.

import type { DadosCadastro, MembroForm } from "@/lib/cadastro";
import { TITULO_ETAPA } from "@/lib/cadastro";
import { MOTIVOS_PROCURA_SCFV } from "@/lib/programa-scfv";
import {
  DOCUMENTOS,
  ROTULO_BENEFICIO,
  ROTULO_ESCOLARIDADE,
  ROTULO_ESTADO_CIVIL,
  ROTULO_ETNIA,
  ROTULO_GRUPO,
  ROTULO_IDENTIDADE_GENERO,
  ROTULO_INSTALACAO,
  ROTULO_MORADIA,
  ROTULO_PERIODO_ESCOLAR,
  ROTULO_REDE_APOIO,
  ROTULO_SIM_NAO,
  ROTULO_TRANSPORTE,
  ROTULO_TURNO,
} from "@/lib/rotulos";

/** Rótulo de cada campo, sem "*" nem "(opcional)" (o formulário acrescenta com `obrigatorio`/`opcional`). */
export const CAMPO = {
  // Etapa 1: responsável
  nomeCompleto: "Nome completo",
  nomeSocial: "Nome social",
  dataNascimento: "Data de nascimento",
  cpf: "CPF",
  nis: "NIS da família",
  rg: "RG",
  telefonePrincipal: "Telefone principal",
  principalWhatsapp: "Esse telefone é WhatsApp?",
  telefoneSecundario: "Telefone secundário",
  email: "E-mail",
  cep: "CEP",
  logradouro: "Rua / logradouro",
  numero: "Número",
  complemento: "Complemento",
  bairro: "Bairro",
  cidade: "Cidade",
  uf: "UF",
  cidadeNascimento: "Cidade onde nasceu",
  escolaridade: "Escolaridade",
  estadoCivil: "Estado civil",
  identidadeGenero: "Identidade de gênero",
  etnia: "Etnia",
  trabalha: "Trabalha?",
  ocupacao: "Ocupação",
  // Etapa 2: composição familiar
  membros: "Pessoas que moram com você",
  membroNome: "Nome",
  parentesco: "Parentesco",
  participa: "Criança que vai participar das atividades da ONG",
  redeApoio: "Rede de apoio",
  redeApoioOutros: "Quais outros?",
  gruposParticipa: "Participa de algum grupo?",
  gruposOutros: "Quais outros grupos?",
  // Etapa 2: criança participante
  escola: "Escola",
  serie: "Série/ano",
  periodoEscolar: "Turno/horário da escola",
  turnoDesejado: "Turno desejado na ONG",
  nisCrianca: "NIS da criança",
  condicaoSaude: "Tem alguma condição de saúde ou alergia?",
  condicaoSaudeQual: "Qual condição de saúde ou alergia?",
  motivoProcura: "Motivo da procura",
  motivoProcuraOutro: "Qual outro motivo?",
  // Etapa 3: situação socioeconômica
  crasReferencia: "CRAS de referência",
  recebeBeneficio: "Recebe algum benefício?",
  beneficios: "Quais?",
  beneficiosOutros: "Qual outro benefício?",
  rendaFamiliarTotal: "Renda familiar total por mês (R$)",
  despesasMensais: "Despesas mensais da família (R$)",
  moradia: "Moradia",
  moradiaOutro: "Qual?",
  instalacoes: "A moradia tem",
  meioTransporte: "Meio de transporte",
  // Etapa 5: saúde e lazer
  problemaSaude: "Tem algum problema de saúde?",
  problemaSaudeQual: "Qual?",
  deficiencia: "Tem alguma deficiência?",
  deficienciaQual: "Qual?",
  ubsReferencia: "UBS de referência",
  lazer: "O que você faz para o lazer?",
} as const;

export const obrigatorio = (rotulo: string) => `${rotulo} *`;
export const opcional = (rotulo: string) => `${rotulo} (opcional)`;

/** Sim/Não dos campos de três estados (o "Não se aplica" é só dos documentos). */
export const OPCOES_SIM_NAO: Record<string, string> = { SIM: "Sim", NAO: "Não" };

// ---------------------------------------------------------------------
// Estrutura para impressão (ficha preenchida e ficha em branco)
// ---------------------------------------------------------------------

type CampoDados = Exclude<keyof DadosCadastro, "membros">;
type CampoMembro = Exclude<keyof MembroForm, "participa" | "criancaId">;

/** Campo da ficha: texto livre (linha) ou escolha (caixinhas com as opções). */
export type ItemFicha<C extends string = CampoDados> = {
  campo: C;
  rotulo: string;
  /** Opções: com `opcoes` vira caixinhas; `multipla` aceita várias. */
  opcoes?: Record<string, string>;
  multipla?: boolean;
  /** Ocupa a linha inteira. */
  largo?: boolean;
  /** Dado sensível (LGPD art. 11): só existe com o consentimento de dados sensíveis. */
  sensivel?: boolean;
  /** Complemento de outra resposta ("Qual?", "Quais outros?"): na ficha preenchida, some quando vazio. */
  condicional?: boolean;
  /** Sigiloso: fora da impressão, a não ser que a equipe peça (motivo da procura). */
  sigiloso?: boolean;
};

export type SecaoFicha = { titulo: string; itens: ItemFicha[]; nota?: string };

const DOCS = Object.entries(DOCUMENTOS).map(
  ([campo, rotulo]): ItemFicha => ({ campo: campo as CampoDados, rotulo, opcoes: ROTULO_SIM_NAO }),
);

export const SECAO_IDENTIFICACAO: SecaoFicha = {
  titulo: TITULO_ETAPA[0],
  nota: "Dados do(a) responsável pela família.",
  itens: [
    { campo: "nomeCompleto", rotulo: CAMPO.nomeCompleto, largo: true },
    { campo: "nomeSocial", rotulo: CAMPO.nomeSocial, largo: true },
    { campo: "dataNascimento", rotulo: CAMPO.dataNascimento },
    { campo: "cpf", rotulo: CAMPO.cpf },
    { campo: "nis", rotulo: CAMPO.nis },
    { campo: "rg", rotulo: CAMPO.rg },
    { campo: "telefonePrincipal", rotulo: CAMPO.telefonePrincipal },
    { campo: "principalWhatsapp", rotulo: CAMPO.principalWhatsapp, opcoes: OPCOES_SIM_NAO },
    { campo: "telefoneSecundario", rotulo: CAMPO.telefoneSecundario },
    { campo: "email", rotulo: CAMPO.email },
    { campo: "cep", rotulo: CAMPO.cep },
    { campo: "logradouro", rotulo: CAMPO.logradouro },
    { campo: "numero", rotulo: CAMPO.numero },
    { campo: "complemento", rotulo: CAMPO.complemento },
    { campo: "bairro", rotulo: CAMPO.bairro },
    { campo: "cidade", rotulo: CAMPO.cidade },
    { campo: "uf", rotulo: CAMPO.uf },
    { campo: "cidadeNascimento", rotulo: CAMPO.cidadeNascimento },
    { campo: "escolaridade", rotulo: CAMPO.escolaridade, opcoes: ROTULO_ESCOLARIDADE, largo: true },
    { campo: "estadoCivil", rotulo: CAMPO.estadoCivil, opcoes: ROTULO_ESTADO_CIVIL, largo: true },
    { campo: "identidadeGenero", rotulo: CAMPO.identidadeGenero, opcoes: ROTULO_IDENTIDADE_GENERO, largo: true, sensivel: true },
    { campo: "etnia", rotulo: CAMPO.etnia, opcoes: ROTULO_ETNIA, largo: true, sensivel: true },
    { campo: "trabalha", rotulo: CAMPO.trabalha, opcoes: OPCOES_SIM_NAO },
    { campo: "ocupacao", rotulo: CAMPO.ocupacao, condicional: true },
  ],
};

/** Rede de apoio e grupos (etapa 2, depois da lista de pessoas). */
export const SECAO_CONVIVENCIA: SecaoFicha = {
  titulo: TITULO_ETAPA[1],
  itens: [
    { campo: "redeApoio", rotulo: CAMPO.redeApoio, opcoes: ROTULO_REDE_APOIO, multipla: true, largo: true },
    { campo: "redeApoioOutros", rotulo: CAMPO.redeApoioOutros, condicional: true, largo: true },
    { campo: "gruposParticipa", rotulo: CAMPO.gruposParticipa, opcoes: ROTULO_GRUPO, multipla: true, largo: true },
    { campo: "gruposOutros", rotulo: CAMPO.gruposOutros, condicional: true, largo: true },
  ],
};

export const SECAO_SOCIOECONOMICA: SecaoFicha = {
  titulo: TITULO_ETAPA[2],
  itens: [
    { campo: "crasReferencia", rotulo: CAMPO.crasReferencia, largo: true },
    { campo: "recebeBeneficio", rotulo: CAMPO.recebeBeneficio, opcoes: OPCOES_SIM_NAO },
    { campo: "beneficios", rotulo: CAMPO.beneficios, condicional: true, opcoes: ROTULO_BENEFICIO, multipla: true },
    { campo: "beneficiosOutros", rotulo: CAMPO.beneficiosOutros, condicional: true, largo: true },
    { campo: "rendaFamiliarTotal", rotulo: CAMPO.rendaFamiliarTotal },
    { campo: "despesasMensais", rotulo: CAMPO.despesasMensais },
    { campo: "moradia", rotulo: CAMPO.moradia, opcoes: ROTULO_MORADIA },
    { campo: "moradiaOutro", rotulo: CAMPO.moradiaOutro, condicional: true },
    { campo: "instalacoes", rotulo: CAMPO.instalacoes, opcoes: ROTULO_INSTALACAO, multipla: true, largo: true },
    { campo: "meioTransporte", rotulo: CAMPO.meioTransporte, opcoes: ROTULO_TRANSPORTE, multipla: true, largo: true },
  ],
};

export const SECAO_DOCUMENTOS: SecaoFicha = {
  titulo: TITULO_ETAPA[3],
  nota: "Você tem os documentos abaixo?",
  itens: DOCS,
};

export const SECAO_SAUDE: SecaoFicha = {
  titulo: TITULO_ETAPA[4],
  itens: [
    { campo: "problemaSaude", rotulo: CAMPO.problemaSaude, opcoes: OPCOES_SIM_NAO, sensivel: true },
    { campo: "problemaSaudeQual", rotulo: CAMPO.problemaSaudeQual, condicional: true, sensivel: true },
    { campo: "deficiencia", rotulo: CAMPO.deficiencia, opcoes: OPCOES_SIM_NAO, sensivel: true },
    { campo: "deficienciaQual", rotulo: CAMPO.deficienciaQual, condicional: true, sensivel: true },
    { campo: "ubsReferencia", rotulo: CAMPO.ubsReferencia, largo: true },
    { campo: "lazer", rotulo: CAMPO.lazer, largo: true },
  ],
};

/** Colunas da tabela "Pessoas que moram com você". */
export const COLUNAS_MEMBRO: ItemFicha<CampoMembro>[] = [
  { campo: "nome", rotulo: CAMPO.membroNome },
  { campo: "parentesco", rotulo: CAMPO.parentesco },
  { campo: "dataNascimento", rotulo: CAMPO.dataNascimento },
  { campo: "trabalha", rotulo: CAMPO.trabalha, opcoes: OPCOES_SIM_NAO },
];

/** Dados de cada criança participante. */
export const CAMPOS_CRIANCA: ItemFicha<CampoMembro>[] = [
  { campo: "escola", rotulo: CAMPO.escola, largo: true },
  { campo: "serie", rotulo: CAMPO.serie },
  { campo: "nis", rotulo: CAMPO.nisCrianca },
  { campo: "periodoEscolar", rotulo: CAMPO.periodoEscolar, opcoes: ROTULO_PERIODO_ESCOLAR, largo: true },
  { campo: "turnoDesejado", rotulo: CAMPO.turnoDesejado, opcoes: ROTULO_TURNO, largo: true },
  // Saúde ou alergia: informação de segurança, impressa sempre (não é "sigiloso") e mesmo sem o consentimento
  // de dados sensíveis (por isso não é marcada como `sensivel`).
  { campo: "condicaoSaude", rotulo: CAMPO.condicaoSaude, opcoes: OPCOES_SIM_NAO, largo: true },
  { campo: "condicaoSaudeQual", rotulo: CAMPO.condicaoSaudeQual, condicional: true, largo: true },
  { campo: "motivoProcura", rotulo: CAMPO.motivoProcura, opcoes: MOTIVOS_PROCURA_SCFV, multipla: true, largo: true, sigiloso: true },
  { campo: "motivoProcuraOutro", rotulo: CAMPO.motivoProcuraOutro, condicional: true, largo: true, sigiloso: true },
];
