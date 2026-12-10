import type { Metadata } from "next";
import Link from "next/link";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { usaTurno } from "@/lib/programa-scfv";
import { nomeComSituacao } from "@/lib/programas";
import { listarProgramas } from "@/lib/programas-servidor";

export const metadata: Metadata = { title: "Painel" };

export default async function PaginaPainel({ searchParams }: PageProps<"/painel">) {
  const usuario = await exigirUsuario();
  const { erro } = await searchParams;
  const ano = new Date().getFullYear();

  // Sem limite de vagas (decisão da ONG, #45): o painel mostra só quantos atendidos ativos há.
  const [triagensPendentes, totalResponsaveis, totalCriancas, programas, ativas] = await Promise.all([
    prisma.triagem.count({ where: { status: "PENDENTE" } }),
    prisma.pessoa.count({ where: { responsavelId: null } }),
    prisma.pessoa.count({ where: { responsavelId: { not: null } } }),
    listarProgramas(),
    prisma.inscricao.groupBy({
      by: ["programaId", "turno"],
      where: { ano, status: "ATIVA" },
      _count: true,
    }),
  ]);

  const ativasDe = (programaId: string, turno?: "MANHA" | "TARDE") =>
    ativas
      .filter((g) => g.programaId === programaId && (turno === undefined || g.turno === turno))
      .reduce((n, g) => n + g._count, 0);
  // Programas desativados só aparecem se ainda tiverem atendidos ativos no ano.
  const visiveis = programas.filter((p) => p.ativo || ativasDe(p.id) > 0);
  const scfv = programas.find((p) => usaTurno(p));
  // Ativas sem turno não entram em manhã nem tarde: as que eram pré-inscritas antes da #53.
  const semTurno = scfv ? ativas.filter((g) => g.programaId === scfv.id && !g.turno).reduce((n, g) => n + g._count, 0) : 0;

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

      <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Indicador titulo="Triagens pendentes" valor={triagensPendentes} />
        <Indicador titulo="Famílias (responsáveis)" valor={totalResponsaveis} />
        <Indicador titulo="Crianças participantes" valor={totalCriancas} />
        {scfv && (
          <>
            <Indicador titulo={`${scfv.nome} · manhã`} valor={ativasDe(scfv.id, "MANHA")} />
            <Indicador titulo={`${scfv.nome} · tarde`} valor={ativasDe(scfv.id, "TARDE")} />
          </>
        )}
      </section>

      {scfv && semTurno > 0 && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {semTurno === 1 ? "1 inscrição ativa" : `${semTurno} inscrições ativas`} no {scfv.nome} sem turno. Escolha o
          turno na ficha de cada criança (
          <Link href={`/painel/cadastros?programa=${scfv.id}&status=ATIVA`} className="underline">
            ver inscrições ativas
          </Link>
          ).
        </p>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Atendidos ativos por programa</h2>
        <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
          {visiveis.map((p) => (
            <li key={p.id} className="flex justify-between px-4 py-3">
              <span>{nomeComSituacao(p)}</span>
              <span className="font-semibold tabular-nums">{ativasDe(p.id)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 text-lg font-semibold">Sem internet?</h2>
        <p className="text-gray-600">
          Imprima a{" "}
          <Link href="/painel/ficha-em-branco" className="text-marca-700 underline">
            ficha em branco
          </Link>{" "}
          para preencher à mão e passe os dados para o sistema depois.
        </p>
      </section>
    </div>
  );
}

function Indicador({ titulo, valor }: { titulo: string; valor: number | string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-sm text-gray-600">{titulo}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{valor}</p>
    </div>
  );
}
