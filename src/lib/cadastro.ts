// Tipos e funções da ficha de cadastro usados no navegador (formulário) e no servidor (validação).
// Todos os valores do formulário são strings/arrays de strings: o servidor converte e valida.

import type { Programa } from "@/generated/prisma/enums";
import { soDigitos } from "@/lib/mascaras";

export type TriEstado = "" | "SIM" | "NAO";

export type MembroForm = {
  nome: string;
  parentesco: string;
  dataNascimento: string; // yyyy-mm-dd
  trabalha: TriEstado;
  renda: string;
};

export type DadosCadastro = {
  programa: Programa | "";
  // Etapa 1
  nomeCompleto: string;
  nomeSocial: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  telefonePrincipal: string;
  principalWhatsapp: TriEstado;
  telefoneSecundario: string;
  email: string;
  dataNascimento: string;
  escolaridade: string;
  estadoCivil: string;
  rg: string;
  cpf: string;
  cidadeNascimento: string;
  identidadeGenero: string;
  etnia: string;
  trabalha: TriEstado;
  ocupacao: string;
  escola: string; // só para FAMILIAS (escola da criança)
  serie: string; // só para FAMILIAS
  periodoEscolar: string; // só para FAMILIAS: "" ou um valor de PeriodoEscolar
  // Etapa 2
  membros: MembroForm[];
  redeApoio: string[];
  redeApoioOutros: string;
  // Etapa 3
  crasReferencia: string;
  recebeBeneficio: TriEstado;
  beneficios: string[];
  beneficiosOutros: string;
  rendaFamiliarTotal: string;
  moradia: string;
  moradiaOutro: string;
  instalacoes: string[];
  meioTransporte: string[];
  despesasMensais: string;
  // Etapa 4
  docCertidaoNascimento: string;
  docIdentidadeFoto: string;
  docCpf: string;
  docCtps: string;
  docTituloEleitor: string;
  docAlistamentoMilitar: string;
  docCartaoSus: string;
  // Etapa 5
  lazer: string;
  gruposParticipa: string[];
  gruposOutros: string;
  problemaSaude: TriEstado;
  problemaSaudeQual: string;
  deficiencia: TriEstado;
  deficienciaQual: string;
  ubsReferencia: string;
  // Etapa 6: termos (issue #7)
  aceiteCondicionalidades: boolean;
  consentimentoDadosSensiveis: TriEstado;
  autorizacaoImagem: TriEstado;
  nomeResponsavel: string;
};

export const MEMBRO_VAZIO: MembroForm = {
  nome: "",
  parentesco: "",
  dataNascimento: "",
  trabalha: "",
  renda: "",
};

export const DADOS_INICIAIS: DadosCadastro = {
  programa: "",
  nomeCompleto: "",
  nomeSocial: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  telefonePrincipal: "",
  principalWhatsapp: "SIM",
  telefoneSecundario: "",
  email: "",
  dataNascimento: "",
  escolaridade: "",
  estadoCivil: "",
  rg: "",
  cpf: "",
  cidadeNascimento: "",
  identidadeGenero: "",
  etnia: "",
  trabalha: "",
  ocupacao: "",
  escola: "",
  serie: "",
  periodoEscolar: "",
  membros: [],
  redeApoio: [],
  redeApoioOutros: "",
  crasReferencia: "",
  recebeBeneficio: "",
  beneficios: [],
  beneficiosOutros: "",
  rendaFamiliarTotal: "",
  moradia: "",
  moradiaOutro: "",
  instalacoes: [],
  meioTransporte: [],
  despesasMensais: "",
  docCertidaoNascimento: "",
  docIdentidadeFoto: "",
  docCpf: "",
  docCtps: "",
  docTituloEleitor: "",
  docAlistamentoMilitar: "",
  docCartaoSus: "",
  lazer: "",
  gruposParticipa: [],
  gruposOutros: "",
  problemaSaude: "",
  problemaSaudeQual: "",
  deficiencia: "",
  deficienciaQual: "",
  ubsReferencia: "",
  aceiteCondicionalidades: false,
  consentimentoDadosSensiveis: "",
  autorizacaoImagem: "",
  nomeResponsavel: "",
};

export const TOTAL_ETAPAS = 6;
export const MAX_MEMBROS = 15;

export const TITULO_ETAPA = [
  "Identificação",
  "Família e rede de apoio",
  "Situação socioeconômica",
  "Documentos",
  "Convivência e saúde",
  "Revisão e envio",
];

/** Etapa (1 a 6) onde cada campo é preenchido; usado para levar a pessoa ao campo com erro. */
export const ETAPA_DO_CAMPO: Record<string, number> = {
  programa: 1,
  nomeCompleto: 1,
  nomeSocial: 1,
  cep: 1,
  logradouro: 1,
  numero: 1,
  complemento: 1,
  bairro: 1,
  cidade: 1,
  uf: 1,
  telefonePrincipal: 1,
  principalWhatsapp: 1,
  telefoneSecundario: 1,
  email: 1,
  dataNascimento: 1,
  escolaridade: 1,
  estadoCivil: 1,
  rg: 1,
  cpf: 1,
  cidadeNascimento: 1,
  identidadeGenero: 1,
  etnia: 1,
  trabalha: 1,
  ocupacao: 1,
  escola: 1,
  serie: 1,
  periodoEscolar: 1,
  membros: 2,
  redeApoio: 2,
  redeApoioOutros: 2,
  crasReferencia: 3,
  recebeBeneficio: 3,
  beneficios: 3,
  beneficiosOutros: 3,
  rendaFamiliarTotal: 3,
  moradia: 3,
  moradiaOutro: 3,
  instalacoes: 3,
  meioTransporte: 3,
  despesasMensais: 3,
  docCertidaoNascimento: 4,
  docIdentidadeFoto: 4,
  docCpf: 4,
  docCtps: 4,
  docTituloEleitor: 4,
  docAlistamentoMilitar: 4,
  docCartaoSus: 4,
  lazer: 5,
  gruposParticipa: 5,
  gruposOutros: 5,
  problemaSaude: 5,
  problemaSaudeQual: 5,
  deficiencia: 5,
  deficienciaQual: 5,
  ubsReferencia: 5,
  aceiteCondicionalidades: 6,
  consentimentoDadosSensiveis: 6,
  autorizacaoImagem: 6,
  nomeResponsavel: 6,
};

// ---------------------------------------------------------------------
// Validações e conversões
// ---------------------------------------------------------------------

/** Confere os dígitos verificadores do CPF. */
export function cpfValido(valor: string) {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const tamanho of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(d[i]) * (tamanho + 1 - i);
    const digito = ((soma * 10) % 11) % 10;
    if (digito !== Number(d[tamanho])) return false;
  }
  return true;
}

/** Aceita yyyy-mm-dd de uma data real, entre 1900 e hoje. */
export function dataValida(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split("-").map(Number);
  const data = new Date(Date.UTC(a, m - 1, d));
  const real = data.getUTCFullYear() === a && data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
  return real && a >= 1900 && valor <= hojeISO();
}

export function hojeISO() {
  const h = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${h.getFullYear()}-${p(h.getMonth() + 1)}-${p(h.getDate())}`;
}

/** Idade em anos completos, ou null se a data for inválida. */
export function calcularIdade(nascimento: string): number | null {
  if (!dataValida(nascimento)) return null;
  const [a, m, d] = nascimento.split("-").map(Number);
  const h = new Date();
  let idade = h.getFullYear() - a;
  if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) idade--;
  return idade;
}

/**
 * Converte um valor em reais digitado pela pessoa ("1.234,56", "1234,5", "800") em "1234.56".
 * Retorna "" se estiver vazio e null se for inválido.
 */
export function parseMoeda(valor: string): string | null {
  let v = valor.replace(/R\$|\s/g, "");
  if (v === "") return "";
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, "");
  return /^\d{1,8}(\.\d{1,2})?$/.test(v) ? v : null;
}

export function formatarMoeda(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Soma das rendas informadas para os membros da família (para sugerir a renda familiar). */
export function somarRendas(membros: MembroForm[]) {
  return membros.reduce((soma, m) => {
    const r = parseMoeda(m.renda);
    return soma + (r ? Number(r) : 0);
  }, 0);
}

/** O CEP é obrigatório (a ONG precisa saber de onde a pessoa vem). Se o CEP não for encontrado, o endereço é digitado à mão. */
export const MENSAGEM_CEP_OBRIGATORIO = "Informe o CEP (8 dígitos). Ele é obrigatório; se não souber, peça ajuda à equipe.";

const EMAIL_SIMPLES = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validação básica por etapa no navegador. O servidor revalida tudo. Retorna a mensagem de erro ou null. */
export function validarEtapa(etapa: number, d: DadosCadastro, escolherPrograma: boolean): string | null {
  if (etapa === 1) {
    if (escolherPrograma && !d.programa) return "Escolha o programa.";
    if (d.nomeCompleto.trim().length < 2) return "Informe o nome completo.";
    if (![10, 11].includes(soDigitos(d.telefonePrincipal).length)) {
      return "Informe o telefone principal com DDD, ex.: (11) 91234-5678.";
    }
    if (d.telefoneSecundario && ![10, 11].includes(soDigitos(d.telefoneSecundario).length)) {
      return "O telefone secundário precisa ter DDD, ou deixe o campo em branco.";
    }
    if (!d.cep.trim()) return MENSAGEM_CEP_OBRIGATORIO;
    if (soDigitos(d.cep).length !== 8) return "O CEP deve ter 8 dígitos, ex.: 01234-567.";
    if (d.email && !EMAIL_SIMPLES.test(d.email.trim())) return "Informe um e-mail válido ou deixe em branco.";
    if (!d.dataNascimento) return "Informe a data de nascimento.";
    if (!dataValida(d.dataNascimento)) return "A data de nascimento é inválida.";
    if (d.cpf && !cpfValido(d.cpf)) return "O CPF informado não é válido.";
  }
  if (etapa === 2) {
    for (const [i, m] of d.membros.entries()) {
      if (!m.nome.trim() || !m.parentesco.trim()) {
        return `Pessoa ${i + 1}: informe o nome e o parentesco, ou remova a linha.`;
      }
      if (m.dataNascimento && !dataValida(m.dataNascimento)) return `Pessoa ${i + 1}: data de nascimento inválida.`;
      if (parseMoeda(m.renda) === null) return `Pessoa ${i + 1}: renda inválida. Use números, ex.: 1500,00.`;
    }
  }
  if (etapa === 3) {
    for (const [campo, rotulo] of [
      ["rendaFamiliarTotal", "A renda familiar"],
      ["despesasMensais", "As despesas mensais"],
    ] as const) {
      if (parseMoeda(d[campo]) === null) return `${rotulo} é inválida. Use números, ex.: 1500,00.`;
    }
  }
  if (etapa === 6) {
    if (!d.aceiteCondicionalidades) return "Para continuar, é preciso aceitar o termo de condicionalidades.";
    if (!d.consentimentoDadosSensiveis) return "Escolha se aceita ou não o registro dos dados sensíveis.";
    if (!d.autorizacaoImagem) return "Escolha se autoriza ou não o uso de imagem.";
    if (d.nomeResponsavel.trim().length < 2) return "Informe o nome de quem está aceitando os termos.";
  }
  return null;
}
