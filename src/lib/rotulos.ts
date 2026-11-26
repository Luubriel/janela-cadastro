import type { OrigemInteresse, Papel, Programa, StatusTriagem } from "@/generated/prisma/enums";

export const ROTULO_PROGRAMA: Record<Programa, string> = {
  MULHERES: "Mulheres",
  FAMILIAS: "Famílias (crianças)",
  MAIS_50: "50+",
};

export const ROTULO_PAPEL: Record<Papel, string> = {
  ADMIN: "Administrador",
  TECNICO: "Técnico",
  EQUIPE: "Equipe",
};

export const VAGAS_POR_TURNO = 15;

export const ROTULO_STATUS_TRIAGEM: Record<StatusTriagem, string> = {
  PENDENTE: "Pendente",
  APROVADA: "Aprovada",
  FORA_DA_AREA: "Fora da área",
  LISTA_ESPERA: "Lista de espera",
  RECUSADA: "Recusada",
};

export const ROTULO_ORIGEM: Record<OrigemInteresse, string> = {
  SITE: "Site",
  WHATSAPP: "WhatsApp",
  INDICACAO: "Indicação",
  PRESENCIAL: "Presencial",
  OUTRO: "Outro",
};
