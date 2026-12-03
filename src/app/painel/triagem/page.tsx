import type { Metadata } from "next";
import Link from "next/link";
import { StatusTriagem } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { nomesAtivos } from "@/lib/listas";
import { normalizarTexto } from "@/lib/mascaras";
import { prisma } from "@/lib/prisma";
import { listarProgramas } from "@/lib/programas-servidor";
import { ROTULO_STATUS_TRIAGEM } from "@/lib/rotulos";
import { FormularioTriagem } from "./formulario-triagem";
import { ItemTriagemLinha } from "./item-triagem";

export const metadata: Metadata = { title: "Triagem" };

const formatarData = (d: Date) =>
  d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function situacaoConvite(c?: { expiraEm: Date; usadoEm: Date | null }) {
  if (!c) return null;
  if (c.usadoEm) return { situacao: "USADO" as const, validoAte: formatarData(c.usadoEm) };
  const situacao = c.expiraEm > new Date() ? ("ENVIADO" as const) : ("EXPIRADO" as const);
  return { situacao, validoAte: formatarData(c.expiraEm) };
}

export default async function PaginaTriagem({ searchParams }: PageProps<"/painel/triagem">) {
  await exigirUsuario();

  const { status } = await searchParams;
  const valor = Array.isArray(status) ? status[0] : status;
  const filtro: StatusTriagem | "TODAS" =
    valor === "TODAS"
      ? "TODAS"
      : Object.values(StatusTriagem).find((s) => s === valor) ?? "PENDENTE";

  const [bairros, programas, triagens, contagens] = await Promise.all([
    nomesAtivos("BAIRRO_ATENDIDO"),
    listarProgramas({ somenteAtivos: true }),
    prisma.triagem.findMany({
      where: filtro === "TODAS" ? undefined : { status: filtro },
      // Pendentes: as mais antigas primeiro (fila). Demais: as mais recentes primeiro.
      orderBy: { criadoEm: filtro === "PENDENTE" ? "asc" : "desc" },
      include: {
        avaliadoPor: { select: { nome: true } },
        programa: { select: { id: true, nome: true, codigo: true, ativo: true } },
        // Só o convite mais recente interessa para a situação exibida.
        convites: { orderBy: { criadoEm: "desc" }, take: 1 },
      },
    }),
    prisma.triagem.groupBy({ by: ["status"], _count: true }),
  ]);

  const bairrosNormalizados = new Set(bairros.map(normalizarTexto));
  const total = (s: StatusTriagem) => contagens.find((c) => c.status === s)?._count ?? 0;
  const abas: { valor: StatusTriagem | "TODAS"; rotulo: string; qtd: number }[] = [
    ...Object.values(StatusTriagem).map((s) => ({
      valor: s,
      rotulo: ROTULO_STATUS_TRIAGEM[s],
      qtd: total(s),
    })),
    { valor: "TODAS", rotulo: "Todas", qtd: contagens.reduce((a, c) => a + c._count, 0) },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Triagem</h1>
        <p className="text-gray-600">Fila de interessados e resultado do estudo de território.</p>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Novo interessado</h2>
        <FormularioTriagem bairros={bairros} programas={programas} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Fila de triagens</h2>
        <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2 text-sm">
          {abas.map((a) => (
            <Link
              key={a.valor}
              href={a.valor === "PENDENTE" ? "/painel/triagem" : `/painel/triagem?status=${a.valor}`}
              aria-current={a.valor === filtro ? "page" : undefined}
              className={
                a.valor === filtro
                  ? "inline-flex min-h-11 items-center rounded-full bg-marca-600 px-4 py-1 font-medium text-white"
                  : "inline-flex min-h-11 items-center rounded-full border border-gray-300 bg-white px-4 py-1 text-gray-700 hover:bg-marca-50"
              }
            >
              {a.rotulo} ({a.qtd})
            </Link>
          ))}
        </nav>

        {triagens.length === 0 ? (
          <p className="rounded-xl border border-gray-200 bg-white px-4 py-6 text-gray-600">
            Nenhuma triagem neste filtro.
          </p>
        ) : (
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
            {triagens.map((t) => (
              <ItemTriagemLinha
                key={t.id}
                bairros={bairros}
                programas={programas}
                item={{
                  id: t.id,
                  nome: t.nome,
                  telefone: t.telefone,
                  cep: t.cep,
                  bairro: t.bairro,
                  programa: t.programa,
                  origem: t.origem,
                  status: t.status,
                  observacao: t.observacao,
                  criadoEm: formatarData(t.criadoEm),
                  avaliadoEm: t.avaliadoEm ? formatarData(t.avaliadoEm) : null,
                  avaliadoPor: t.avaliadoPor?.nome ?? null,
                  bairroNaArea:
                    t.bairro && bairros.length > 0 ? bairrosNormalizados.has(normalizarTexto(t.bairro)) : null,
                  convite: situacaoConvite(t.convites[0]),
                }}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
