import "server-only";
import type { TipoOpcao } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export const ROTULO_TIPO_OPCAO: Record<TipoOpcao, string> = {
  CRAS: "CRAS de referência",
  UBS: "UBS de referência",
  BAIRRO_ATENDIDO: "Bairros da área de atendimento",
};

/** Nomes das opções ativas de um tipo, em ordem alfabética (só os nomes: seguro para páginas públicas). */
export async function nomesAtivos(tipo: TipoOpcao): Promise<string[]> {
  const opcoes = await prisma.opcaoLista.findMany({
    where: { tipo, ativo: true },
    select: { nome: true },
    orderBy: { nome: "asc" },
  });
  return opcoes.map((o) => o.nome);
}

export async function sugestoesDoFormulario() {
  const [cras, ubs] = await Promise.all([nomesAtivos("CRAS"), nomesAtivos("UBS")]);
  return { cras, ubs };
}
