import type { Metadata } from "next";
import { Programa } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA } from "@/lib/rotulos";

export const metadata: Metadata = { title: "Painel" };

export default async function PaginaPainel({ searchParams }: PageProps<"/painel">) {
  const usuario = await exigirUsuario();
  const { erro } = await searchParams;
  const ano = new Date().getFullYear();

  const [triagensPendentes, totalPessoas, ativasPorPrograma, criancasPorTurno, limites] = await Promise.all([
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
    prisma.limiteVagas.findMany({ where: { ano } }),
  ]);

  const ativas = (p: Programa) => ativasPorPrograma.find((g) => g.programa === p)?._count ?? 0;
  const turno = (t: "MANHA" | "TARDE") => criancasPorTurno.find((g) => g.turno === t)?._count ?? 0;
  const limite = (p: Programa, t: "MANHA" | "TARDE" | null = null) =>
    limites.find((l) => l.programa === p && l.turno === t)?.vagas ?? null;

  return (
    <div className="flex flex-col gap-8">
      {erro === "sem-permissao" && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Você não tem permissão para acessar aquela página.
        </p>
      )}

      <div>
        <h1 className="text-2xl font-semibold">Olá, {usuario.nome.split(" ")[0]}</h1>
        <p className="text-gray-600">Resumo de {ano}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Triagens pendentes" valor={triagensPendentes} />
        <Indicador titulo="Pessoas cadastradas" valor={totalPessoas} />
        <Indicador
          titulo="Crianças · manhã"
          valor={turno("MANHA")}
          limite={limite("FAMILIAS", "MANHA")}
        />
        <Indicador
          titulo="Crianças · tarde"
          valor={turno("TARDE")}
          limite={limite("FAMILIAS", "TARDE")}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Inscrições ativas por programa</h2>
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
          {Object.values(Programa).map((p) => (
            <li key={p} className="flex justify-between px-4 py-3">
              <span>{ROTULO_PROGRAMA[p]}</span>
              <span>
                <span className="font-semibold">{ativas(p)}</span>
                {p !== "FAMILIAS" && (
                  <span className="text-sm text-gray-600">
                    {limite(p) !== null ? ` / ${limite(p)}` : " · sem limite definido"}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Indicador({ titulo, valor, limite }: { titulo: string; valor: number | string; limite?: number | null }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-600">{titulo}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">
        {valor}
        {limite !== undefined &&
          (limite !== null ? ` / ${limite}` : <span className="ml-1 text-sm font-normal text-gray-600">· sem limite definido</span>)}
      </p>
    </div>
  );
}
