// Tipos e funções da ficha de cadastro usados no navegador (formulário) e no servidor (validação).
// Todos os valores do formulário são strings/arrays de strings: o servidor converte e valida.

import { reaisParaMoeda, soDigitos } from "@/lib/mascaras";

export type TriEstado = "" | "SIM" | "NAO";

/**
 * Pessoa da composição familiar. Sem renda por membro (#44): vale só a renda familiar total.
 * `participa` marca a criança que vai participar das atividades da ONG: ela vira uma Pessoa simples
 * ligada ao responsável (`criancaId`, na edição) e os campos da criança passam a ser obrigatórios.
 */
export type MembroForm = {
  nome: string;
  parentesco: string;
  dataNascimento: string; // yyyy-mm-dd (obrigatória)
  trabalha: TriEstado;
  participa: boolean;
  criancaId: string; // id da Pessoa da criança já gravada (edição) ou ""
  escola: string;
  serie: string;
  periodoEscolar: string; // turno/horário da escola: "" ou um valor de PeriodoEscolar
  turnoDesejado: string; // turno na ONG: "" ou um valor de Turno
  nis: string;
  condicaoSaude: TriEstado; // condição de saúde ou alergia (#49): dado sensível, guardado mesmo sem consentimento
  condicaoSaudeQual: string;
  motivoProcura: string[]; // códigos de MOTIVOS_PROCURA_SCFV
  motivoProcuraOutro: string;
};

/** Ficha do RESPONSÁVEL (adulto). As crianças participantes vêm em `membros`. */
export type DadosCadastro = {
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
  nis: string; // NIS da família (semi-obrigatório: ver `nisPendentes`)
  cidadeNascimento: string;
  identidadeGenero: string;
  etnia: string;
  trabalha: TriEstado;
  ocupacao: string;
  // Etapa 2
  membros: MembroForm[];
  redeApoio: string[];
  redeApoioOutros: string;
  gruposParticipa: string[];
  gruposOutros: string;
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
  participa: false,
  criancaId: "",
  escola: "",
  serie: "",
  periodoEscolar: "",
  turnoDesejado: "",
  nis: "",
  condicaoSaude: "",
  condicaoSaudeQual: "",
  motivoProcura: [],
  motivoProcuraOutro: "",
};

export const DADOS_INICIAIS: DadosCadastro = {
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
  nis: "",
  cidadeNascimento: "",
  identidadeGenero: "",
  etnia: "",
  trabalha: "",
  ocupacao: "",
  membros: [],
  redeApoio: [],
  redeApoioOutros: "",
  gruposParticipa: [],
  gruposOutros: "",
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

/**
 * Formulário já preenchido com o que a própria pessoa informou na triagem: modo entrevista (#46) e link da
 * ficha (#51). "O que procura" e as observações da equipe ficam de fora.
 */
export function dadosDaTriagem(t: {
  nome: string;
  telefone: string;
  cep: string | null;
  cidade: string | null;
  bairro: string | null;
}): DadosCadastro {
  return {
    ...DADOS_INICIAIS,
    nomeCompleto: t.nome,
    telefonePrincipal: t.telefone,
    cep: t.cep ?? "",
    cidade: t.cidade ?? "",
    bairro: t.bairro ?? "",
  };
}

export const TOTAL_ETAPAS = 6;
export const MAX_MEMBROS = 15;

export const TITULO_ETAPA = [
  "Identificação",
  "Composição familiar",
  "Situação socioeconômica",
  "Documentos",
  "Saúde e lazer",
  "Revisão e envio",
];

/** Etapa (1 a 6) onde cada campo é preenchido; usado para levar a pessoa ao campo com erro. */
export const ETAPA_DO_CAMPO: Record<string, number> = {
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
  nis: 1,
  cidadeNascimento: 1,
  identidadeGenero: 1,
  etnia: 1,
  trabalha: 1,
  ocupacao: 1,
  membros: 2,
  redeApoio: 2,
  redeApoioOutros: 2,
  gruposParticipa: 2,
  gruposOutros: 2,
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

/** Confere o dígito verificador do NIS (PIS/PASEP/NIT, 11 dígitos). */
export function nisValido(valor: string) {
  const d = soDigitos(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const soma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
  const resto = 11 - (soma % 11);
  return (resto >= 10 ? 0 : resto) === Number(d[10]);
}

export const MENSAGEM_NIS_INVALIDO = "O NIS informado não é válido (11 dígitos, como no cartão do Bolsa Família ou do CadÚnico).";

/**
 * De quem falta o NIS (#48): "família" (o NIS do responsável) e o nome de cada criança participante.
 * O NIS é semi-obrigatório: não bloqueia o cadastro, mas fica marcado como pendente até ser preenchido.
 */
export function nisPendentes(familia: { nis: string | null } | null, criancas: { nome: string; nis: string | null }[]) {
  return [...(familia && !familia.nis ? ["família"] : []), ...criancas.filter((c) => !c.nis).map((c) => c.nome)];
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
 * Converte um valor em reais ("R$ 1.234,56", "1234,5", "800") em "1234.56" (o "800" sem vírgula é R$ 800,00).
 * Retorna "" se estiver vazio e null se for inválido.
 */
export function parseMoeda(valor: string): string | null {
  const v = reaisParaMoeda(valor);
  return v ? v.replace(/\./g, "").replace(",", ".") : v;
}

export function formatarMoeda(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** O CEP é obrigatório (a ONG precisa saber de onde a pessoa vem). Se o CEP não for encontrado, o endereço é digitado à mão. */
export const MENSAGEM_CEP_OBRIGATORIO = "Informe o CEP (8 dígitos). Ele é obrigatório; se não souber, peça ajuda à equipe.";

const EMAIL_SIMPLES = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Nome para as mensagens de erro de uma pessoa da composição familiar. */
function quem(m: MembroForm, i: number) {
  return m.nome.trim() || `Pessoa ${i + 1}`;
}

/**
 * Problema nos dados de uma criança participante (formulário), ou null. Os mesmos campos que
 * `pendenciasCriancaScfv` (programa-scfv.ts) exige para inscrever no SCFV.
 */
export function problemaCrianca(m: MembroForm, i: number): string | null {
  const n = quem(m, i);
  if (!m.escola.trim()) return `${n}: informe a escola da criança.`;
  if (!m.serie.trim()) return `${n}: informe a série/ano.`;
  if (!m.periodoEscolar) return `${n}: informe o turno/horário da escola.`;
  if (!m.turnoDesejado) return `${n}: escolha o turno desejado na ONG (manhã ou tarde).`;
  // O NIS não bloqueia (#48); só precisa ser válido quando informado.
  if (m.nis && !nisValido(m.nis)) return `${n}: ${MENSAGEM_NIS_INVALIDO.charAt(0).toLowerCase()}${MENSAGEM_NIS_INVALIDO.slice(1)}`;
  if (m.condicaoSaude === "SIM" && !m.condicaoSaudeQual.trim()) return `${n}: diga qual é a condição de saúde ou alergia.`;
  if (m.motivoProcura.length === 0) return `${n}: marque o motivo da procura.`;
  if (m.motivoProcura.includes("OUTROS") && !m.motivoProcuraOutro.trim()) return `${n}: descreva o outro motivo da procura.`;
  return null;
}

/** Validação básica por etapa no navegador. O servidor revalida tudo. Retorna a mensagem de erro ou null. */
export function validarEtapa(etapa: number, d: DadosCadastro): string | null {
  if (etapa === 1) {
    if (d.nomeCompleto.trim().length < 2) return "Informe o nome completo.";
    if (!d.dataNascimento) return "Informe a data de nascimento.";
    if (!dataValida(d.dataNascimento)) return "A data de nascimento é inválida.";
    if (!d.cpf.trim()) return "Informe o CPF do(a) responsável.";
    if (!cpfValido(d.cpf)) return "O CPF informado não é válido.";
    if (d.nis && !nisValido(d.nis)) return MENSAGEM_NIS_INVALIDO;
    if (![10, 11].includes(soDigitos(d.telefonePrincipal).length)) {
      return "Informe o telefone principal com DDD, ex.: (11) 91234-5678.";
    }
    if (d.telefoneSecundario && ![10, 11].includes(soDigitos(d.telefoneSecundario).length)) {
      return "O telefone secundário precisa ter DDD, ou deixe o campo em branco.";
    }
    if (d.email && !EMAIL_SIMPLES.test(d.email.trim())) return "Informe um e-mail válido ou deixe em branco.";
    if (!d.cep.trim()) return MENSAGEM_CEP_OBRIGATORIO;
    if (soDigitos(d.cep).length !== 8) return "O CEP deve ter 8 dígitos, ex.: 01234-567.";
  }
  if (etapa === 2) {
    for (const [i, m] of d.membros.entries()) {
      if (!m.nome.trim() || !m.parentesco.trim()) {
        return `Pessoa ${i + 1}: informe o nome e o parentesco, ou remova a pessoa.`;
      }
      if (!m.dataNascimento) return `${quem(m, i)}: informe a data de nascimento.`;
      if (!dataValida(m.dataNascimento)) return `${quem(m, i)}: data de nascimento inválida.`;
      if (m.participa) {
        const problema = problemaCrianca(m, i);
        if (problema) return problema;
      }
    }
  }
  if (etapa === 3) {
    if (!d.crasReferencia.trim()) return "Informe o CRAS de referência (escolha da lista ou digite o nome).";
    for (const [campo, rotulo] of [
      ["rendaFamiliarTotal", "A renda familiar"],
      ["despesasMensais", "As despesas mensais"],
    ] as const) {
      if (parseMoeda(d[campo]) === null) return `${rotulo} é inválida. Use números, ex.: 1500,00.`;
    }
  }
  if (etapa === 5) {
    if (!d.ubsReferencia.trim()) return "Informe a UBS de referência (escolha da lista ou digite o nome).";
  }
  if (etapa === 6) {
    if (!d.aceiteCondicionalidades) return "Para continuar, é preciso aceitar o termo de condicionalidades.";
    if (!d.consentimentoDadosSensiveis) return "Escolha se aceita ou não o registro dos dados sensíveis.";
    if (!d.autorizacaoImagem) return "Responda se autoriza ou não o uso de imagem.";
    if (d.nomeResponsavel.trim().length < 2) return "Informe o nome de quem está aceitando os termos.";
  }
  return null;
}
