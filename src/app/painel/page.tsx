import type { Metadata } from "next";
import { Programa } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA, VAGAS_POR_TURNO } from "@/lib/rotulos";

export const metadata: Metadata = { title: "Painel" };

export default async function PaginaPainel({ searchParams }: PageProps<"/painel">) {
  const usuario = await exigirUsuario();
  const { erro } = await searchParams;
  const ano = new Date().getFullYear();

  const [triagensPendentes, totalPessoas, ativasPorPrograma, criancasPorTurno] = await Promise.all([
    prisma.triagem.count({ where: { status: "PENDENTE" } }),
    prisma.pessoa.count(),
    prisma.inscricao.groupBy({
      by: ["programa"],
      where: { ano, status: "ATIVA" },
      _count: true,
    }),
    prisma.inscricao.groupBy({
      by: ["turno"],
      where: { ano, programa: "FAMILIAS", status: "ATIVA" },
      _count: true,
    }),
  ]);

  const ativas = (p: Programa) => ativasPorPrograma.find((g) => g.programa === p)?._count ?? 0;
  const turno = (t: "MANHA" | "TARDE") => criancasPorTurno.find((g) => g.turno === t)?._count ?? 0;

  return (
    <div className="flex flex-col gap-8">
      {erro === "sem-permissao" && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Você não tem permissão para acessar aquela página.
        </p>
      )}

      <div>
        <h1 className="text-2xl font-semibold">Olá, {usuario.nome.split(" ")[0]}</h1>
        <p className="text-slate-600">Resumo de {ano}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Triagens pendentes" valor={triagensPendentes} />
        <Indicador titulo="Pessoas cadastradas" valor={totalPessoas} />
        <Indicador
          titulo="Crianças · manhã"
          valor={`${turno("MANHA")} / ${VAGAS_POR_TURNO}`}
        />
        <Indicador
          titulo="Crianças · tarde"
          valor={`${turno("TARDE")} / ${VAGAS_POR_TURNO}`}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Inscrições ativas por programa</h2>
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {Object.values(Programa).map((p) => (
            <li key={p} className="flex justify-between px-4 py-3">
              <span>{ROTULO_PROGRAMA[p]}</span>
              <span className="font-semibold">{ativas(p)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Indicador({ titulo, valor }: { titulo: string; valor: number | string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{titulo}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}
