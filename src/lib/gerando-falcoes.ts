import type { Prisma } from "@/generated/prisma/client";
import { formatarDataUtc, idadeDe } from "@/lib/formatar";
import { ROTULO_BENEFICIO, ROTULO_ESCOLARIDADE, ROTULO_ESTADO_CIVIL } from "@/lib/rotulos";

export type PessoaParaGF = Prisma.PessoaGetPayload<{ include: { membrosFamilia: true } }>;

export type CampoGF = { rotulo: string; valor: string };

type Definicao = { rotulo: string; valor: (p: PessoaParaGF) => string | null | undefined };

const moeda = (v: { toNumber: () => number } | null) =>
  v === null ? "" : v.toNumber().toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * ORDEM DOS CAMPOS DO RESUMO PARA A GERANDO FALCÕES.
 *
 * Ainda não temos a ficha da Gerando Falcões. Esta ordem é provisória: quando a ONG enviar a ficha,
 * reordene, renomeie, remova ou acrescente itens abaixo para ficar igual à sequência da ficha deles
 * (cada item vira uma linha com botão "Copiar" na tela). Nada mais precisa mudar.
 */
const CAMPOS: Definicao[] = [
  { rotulo: "Nome completo", valor: (p) => p.nomeCompleto },
  { rotulo: "Nome social", valor: (p) => p.nomeSocial },
  { rotulo: "CPF", valor: (p) => p.cpf },
  { rotulo: "NIS", valor: (p) => p.nis },
  { rotulo: "RG", valor: (p) => p.rg },
  { rotulo: "Data de nascimento", valor: (p) => formatarDataUtc(p.dataNascimento) },
  { rotulo: "Telefone", valor: (p) => p.telefonePrincipal },
  { rotulo: "E-mail", valor: (p) => p.email },
  { rotulo: "CEP", valor: (p) => p.cep },
  {
    rotulo: "Endereço completo",
    valor: (p) =>
      [[p.logradouro, p.numero].filter(Boolean).join(", "), p.complemento].filter(Boolean).join(" - "),
  },
  { rotulo: "Bairro", valor: (p) => p.bairro },
  { rotulo: "Cidade/UF", valor: (p) => [p.cidade, p.uf].filter(Boolean).join("/") },
  { rotulo: "Escolaridade", valor: (p) => (p.escolaridade ? ROTULO_ESCOLARIDADE[p.escolaridade] : null) },
  { rotulo: "Estado civil", valor: (p) => (p.estadoCivil ? ROTULO_ESTADO_CIVIL[p.estadoCivil] : null) },
  { rotulo: "Renda familiar", valor: (p) => moeda(p.rendaFamiliarTotal) },
  {
    rotulo: "Composição familiar",
    valor: (p) =>
      p.membrosFamilia
        .map((m) => `${m.nome} (${[m.parentesco, m.dataNascimento ? `${idadeDe(m.dataNascimento)} anos` : ""].filter(Boolean).join(", ")})`)
        .join("; "),
  },
  {
    rotulo: "Benefícios",
    valor: (p) =>
      p.beneficios
        .map((b) => (b === "OUTROS" && p.beneficiosOutros ? `Outros: ${p.beneficiosOutros}` : (ROTULO_BENEFICIO[b] ?? b)))
        .join(", "),
  },
];

export function camposParaGF(p: PessoaParaGF): CampoGF[] {
  return CAMPOS.map((c) => ({ rotulo: c.rotulo, valor: c.valor(p)?.trim() ?? "" }));
}
