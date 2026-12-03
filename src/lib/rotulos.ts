import type {
  OrigemInteresse,
  Papel,
  PeriodoEscolar,
  StatusInscricao,
  StatusTriagem,
  TipoConsentimento,
  Turno,
} from "@/generated/prisma/enums";

// TECNICO e EQUIPE são legados (#40): até a migração de limpeza, aparecem como Colaborador.
export const ROTULO_PAPEL: Record<Papel, string> = {
  ADMIN: "Administrador",
  COLABORADOR: "Colaborador",
  TECNICO: "Colaborador",
  EQUIPE: "Colaborador",
};

/** Papéis que o administrador pode atribuir na tela de usuários. */
export const PAPEIS_ATRIBUIVEIS = ["ADMIN", "COLABORADOR"] as const satisfies readonly Papel[];

export const ROTULO_STATUS_TRIAGEM: Record<StatusTriagem, string> = {
  PENDENTE: "Pendente",
  APROVADA: "Aprovada",
  FORA_DA_AREA: "Fora da área",
  LISTA_ESPERA: "Lista de espera",
  RECUSADA: "Recusada",
};

// Como a pessoa conheceu a ONG (#46), na ordem das opções.
export const ROTULO_ORIGEM: Record<OrigemInteresse, string> = {
  SITE: "Site",
  REDE_SOCIAL: "Rede social",
  PLACA: "Viu a placa / passou na frente",
  WHATSAPP: "WhatsApp",
  INDICACAO: "Indicação",
  PRESENCIAL: "Presencial",
  OUTRO: "Outro",
};

// ---------------------------------------------------------------------
// Ficha de cadastro
// ---------------------------------------------------------------------

export const ROTULO_ESCOLARIDADE: Record<string, string> = {
  NAO_ALFABETIZADO: "Não alfabetizado(a)",
  FUNDAMENTAL_INCOMPLETO: "Fundamental incompleto",
  FUNDAMENTAL_COMPLETO: "Fundamental completo",
  MEDIO_INCOMPLETO: "Médio incompleto",
  MEDIO_COMPLETO: "Médio completo",
  SUPERIOR_INCOMPLETO: "Superior incompleto",
  SUPERIOR_COMPLETO: "Superior completo",
  POS_GRADUACAO: "Pós-graduação",
};

export const ROTULO_ESTADO_CIVIL: Record<string, string> = {
  SOLTEIRO: "Solteiro(a)",
  CASADO: "Casado(a)",
  UNIAO_ESTAVEL: "União estável",
  DIVORCIADO: "Divorciado(a)",
  VIUVO: "Viúvo(a)",
};

export const ROTULO_IDENTIDADE_GENERO: Record<string, string> = {
  HOMEM_CIS: "Homem cis",
  HOMEM_TRANS: "Homem trans",
  MULHER_CIS: "Mulher cis",
  MULHER_TRANS: "Mulher trans",
  NAO_BINARIO: "Não binário",
  PREFIRO_NAO_DECLARAR: "Prefiro não declarar",
};

export const ROTULO_ETNIA: Record<string, string> = {
  BRANCA: "Branca",
  PRETA: "Preta",
  PARDA: "Parda",
  AMARELA: "Amarela",
  INDIGENA: "Indígena",
  PREFIRO_NAO_DECLARAR: "Prefiro não declarar",
};

export const ROTULO_REDE_APOIO: Record<string, string> = {
  FAMILIA: "Família",
  ONG: "ONG",
  AMIGOS: "Amigos(as)",
  OUTROS: "Outros",
};

export const ROTULO_BENEFICIO: Record<string, string> = {
  BOLSA_FAMILIA: "Bolsa Família",
  BPC: "BPC",
  AUXILIO_GAS: "Auxílio Gás",
  OUTROS: "Outros",
};

export const ROTULO_MORADIA: Record<string, string> = {
  PROPRIA: "Própria",
  ALUGADA: "Alugada",
  OUTRO: "Outro",
};

export const ROTULO_INSTALACAO: Record<string, string> = {
  AGUA: "Água",
  LUZ: "Luz",
  ESGOTO: "Esgoto",
  INTERNET: "Internet",
  GAS: "Gás de cozinha ou encanado",
};

export const ROTULO_TRANSPORTE: Record<string, string> = {
  ONIBUS_METRO_TREM: "Ônibus, metrô ou trem",
  A_PE: "A pé",
  BICICLETA: "Bicicleta",
  CARRO: "Carro próprio",
  MOTO: "Moto",
  APLICATIVO: "Aplicativo",
  OUTRO: "Outro",
};

export const ROTULO_PERIODO_ESCOLAR: Record<PeriodoEscolar, string> = {
  MANHA: "Manhã",
  TARDE: "Tarde",
  INTEGRAL: "Integral",
  NAO_ESTUDA: "Não estuda",
};

/** Dica para a equipe escolher o turno na ONG (contraturno). Nunca decide sozinha. */
export function dicaTurnoPorPeriodoEscolar(periodo: PeriodoEscolar | null | undefined): string | null {
  if (periodo === "MANHA") return "A criança estuda de manhã: sugerir o turno da tarde.";
  if (periodo === "TARDE") return "A criança estuda à tarde: sugerir o turno da manhã.";
  if (periodo === "INTEGRAL") return "A criança estuda em período integral: converse com a família sobre o melhor turno.";
  if (periodo === "NAO_ESTUDA") return "A criança não estuda: qualquer turno serve.";
  return null;
}

export const ROTULO_SIM_NAO: Record<string, string> = {
  SIM: "Sim",
  NAO: "Não",
  NAO_SE_APLICA: "Não se aplica",
};

export const ROTULO_GRUPO: Record<string, string> = {
  TORCIDA: "Torcida organizada",
  CONVIVENCIA: "Grupos de convivência",
  VOLUNTARIOS: "Grupo de voluntários",
  OUTROS: "Outros",
};

/** Documentos da etapa 4: campo da Pessoa -> rótulo. */
export const DOCUMENTOS: Record<string, string> = {
  docCertidaoNascimento: "Certidão de nascimento",
  docIdentidadeFoto: "Documento com foto",
  docCpf: "CPF",
  docCtps: "CTPS (carteira de trabalho)",
  docTituloEleitor: "Título de eleitor",
  docAlistamentoMilitar: "Alistamento militar",
  docCartaoSus: "Cartão SUS",
};

// ---------------------------------------------------------------------
// Inscrição
// ---------------------------------------------------------------------

export const ROTULO_STATUS_INSCRICAO: Record<StatusInscricao, string> = {
  PRE_INSCRITA: "Pré-inscrita",
  ATIVA: "Ativa",
  LISTA_ESPERA: "Lista de espera",
  DESLIGADA: "Desligada",
};

export const ROTULO_TURNO: Record<Turno, string> = {
  MANHA: "Manhã",
  TARDE: "Tarde",
};

export const ROTULO_TIPO_CONSENTIMENTO: Record<TipoConsentimento, string> = {
  CONDICIONALIDADES: "Condicionalidades de atendimento",
  DADOS_SENSIVEIS: "Registro de dados sensíveis",
  USO_IMAGEM: "Uso de imagem",
};
