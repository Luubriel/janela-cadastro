import * as z from "zod";
import { OrigemInteresse } from "@/generated/prisma/enums";
import { mascaraCep, mascaraTelefone, soDigitos } from "@/lib/mascaras";

// Dados da triagem (#46), validados igual no painel e no formulário público. Sem programa: o
// colaborador inscreve depois, na ficha.

/** Opções de "como conheceu a ONG", na ordem da tela. */
export const ORIGENS: OrigemInteresse[] = [
  "SITE",
  "REDE_SOCIAL",
  "PLACA",
  "WHATSAPP",
  "INDICACAO",
  "PRESENCIAL",
  "OUTRO",
];

export const MAX_MOTIVO = 300;

/** Nome do campo-isca (honeypot) do formulário público: escondido de quem usa o site; robôs costumam preenchê-lo. */
export const CAMPO_ISCA = "pagina_pessoal";

const opcional = (max: number, erro: string) =>
  z
    .string()
    .trim()
    .max(max, { error: erro })
    .transform((v) => (v === "" ? null : v));

export const DadosTriagemSchema = z.object({
  nome: z.string().trim().min(2, { error: "Informe o nome." }).max(120, { error: "O nome pode ter no máximo 120 caracteres." }),
  telefone: z
    .string()
    .refine((v) => [10, 11].includes(soDigitos(v).length), {
      error: "Informe o telefone com DDD, ex.: (11) 91234-5678.",
    })
    .transform(mascaraTelefone),
  cep: z
    .string()
    .trim()
    .refine((v) => v === "" || soDigitos(v).length === 8, { error: "O CEP deve ter 8 dígitos." })
    .transform((v) => (v === "" ? null : mascaraCep(v))),
  cidade: opcional(80, "A cidade pode ter no máximo 80 caracteres."),
  bairro: opcional(80, "O bairro pode ter no máximo 80 caracteres."),
  origem: z.enum(OrigemInteresse, { error: "Escolha como conheceu a ONG." }),
  motivo: opcional(MAX_MOTIVO, `Escreva em até ${MAX_MOTIVO} caracteres.`),
});

export const CAMPOS_TRIAGEM = ["nome", "telefone", "cep", "cidade", "bairro", "origem", "motivo"] as const;

export function lerCampos(formData: FormData, campos: readonly string[]) {
  return Object.fromEntries(campos.map((c) => [c, String(formData.get(c) ?? "")]));
}
