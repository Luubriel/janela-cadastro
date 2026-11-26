import type { Papel, Programa } from "@/generated/prisma/enums";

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
