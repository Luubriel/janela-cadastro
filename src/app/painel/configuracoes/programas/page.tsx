import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { CODIGO_SCFV } from "@/lib/programa-scfv";
import { CODIGO_DECOLAGEM } from "@/lib/programas";
import { FormularioNovoPrograma, LinhaPrograma } from "./componentes";

export const metadata: Metadata = { title: "Programas" };

/** Comportamentos internos fixos, explicados ao Admin (o código em si não aparece nem é editável). */
const REGRA_DO_CODIGO: Record<string, string> = {
  [CODIGO_SCFV]: "Regra fixa: turno (manhã ou tarde) e aviso de idade de 6 a 11 anos e 11 meses.",
  [CODIGO_DECOLAGEM]: "Resumo e marcação para a Gerando Falcões.",
};

export default async function PaginaProgramas() {
  await exigirUsuario(["ADMIN"]);
  const programas = await prisma.programa.findMany({
    orderBy: [{ ordem: { sort: "asc", nulls: "last" } }, { nome: "asc" }],
    include: { _count: { select: { inscricoes: true } } },
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Programas</h1>
        <p className="text-gray-600">
          Programas que aparecem na triagem, no cadastro e nas inscrições. Nada é apagado: um programa
          desativado deixa de aparecer para novas inscrições, mas o histórico continua igual.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Novo programa</h2>
        <FormularioNovoPrograma />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Programas cadastrados</h2>
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
          {programas.map((p) => (
            <LinhaPrograma
              key={p.id}
              id={p.id}
              nome={p.nome}
              ativo={p.ativo}
              inscricoes={p._count.inscricoes}
              regra={p.codigo ? (REGRA_DO_CODIGO[p.codigo] ?? null) : null}
            />
          ))}
          {programas.length === 0 && <li className="px-4 py-4 text-sm text-gray-600">Nenhum programa cadastrado.</li>}
        </ul>
      </section>
    </div>
  );
}
