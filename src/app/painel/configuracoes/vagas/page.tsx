import type { Metadata } from "next";
import type { Programa } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { FormularioNovoLimite, LinhaLimite } from "./componentes";

export const metadata: Metadata = { title: "Limites de vagas" };

export default async function PaginaVagas() {
  await exigirUsuario(["ADMIN"]);
  const [limites, ativas] = await Promise.all([
    prisma.limiteVagas.findMany({ orderBy: [{ ano: "desc" }, { programa: "asc" }, { turno: "asc" }] }),
    prisma.inscricao.groupBy({ by: ["programa", "ano", "turno"], where: { status: "ATIVA" }, _count: true }),
  ]);
  const ocupadas = (programa: Programa, ano: number, turno: string | null) =>
    ativas
      .filter((a) => a.programa === programa && a.ano === ano && (turno === null || a.turno === turno))
      .reduce((n, a) => n + a._count, 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Limites de vagas</h1>
        <p className="text-gray-600">
          Quantas inscrições ativas cada programa aceita por ano. Em Famílias o limite é por turno; nos demais
          programas vale para o programa inteiro. Programa e ano sem limite cadastrado não têm trava: a aprovação nunca
          é bloqueada. O limite não pode ficar abaixo das vagas ativas já ocupadas.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Novo limite</h2>
        <FormularioNovoLimite anoAtual={new Date().getFullYear()} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Limites cadastrados</h2>
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
          {limites.map((l) => (
            <LinhaLimite
              key={l.id}
              programa={l.programa}
              ano={l.ano}
              turno={l.turno}
              vagas={l.vagas}
              ocupadas={ocupadas(l.programa, l.ano, l.turno)}
            />
          ))}
          {limites.length === 0 && (
            <li className="px-4 py-4 text-sm text-gray-600">Nenhum limite cadastrado: todos os programas estão sem limite.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
