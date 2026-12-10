import type { Metadata } from "next";
import Link from "next/link";
import { StatusTriagem } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { ehSitioDasMadres, textoLocalizacao } from "@/lib/localizacao";
import { prisma } from "@/lib/prisma";
import { ROTULO_STATUS_TRIAGEM } from "@/lib/rotulos";
import { CopiarLinkTriagem } from "./copiar-link-triagem";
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

  const [triagens, contagens] = await Promise.all([
    prisma.triagem.findMany({
      where: filtro === "TODAS" ? undefined : { status: filtro },
      // Pendentes: por ordem de chegada (as mais antigas primeiro). Demais: as mais recentes primeiro.
      orderBy: { criadoEm: filtro === "PENDENTE" ? "asc" : "desc" },
      include: {
        avaliadoPor: { select: { nome: true } },
        // Só o convite mais recente interessa para a situação exibida.
        convites: { orderBy: { criadoEm: "desc" }, take: 1 },
      },
    }),
    prisma.triagem.groupBy({ by: ["status"], _count: true }),
  ]);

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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Triagem</h1>
          <p className="text-gray-600">
            Todo cadastro começa aqui: fila de interessados, por ordem de chegada, e o resultado da triagem.
          </p>
        </div>
        <CopiarLinkTriagem />
      </div>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Novo interessado</h2>
        <p className="mb-3 text-sm text-gray-600">
          Para quem procura a ONG pessoalmente ou por telefone. Quem preferir pode preencher sozinho pelo link da
          triagem (botão acima), que você pode mandar pelo WhatsApp.
        </p>
        <FormularioTriagem />
      </section>

      {/* As pílulas apontam para #fila: sem a âncora, o Link volta ao topo e a fila some de vista (#56). scroll-mt-10 passa da faixa fixa da demonstração. */}
      <section id="fila" className="flex scroll-mt-10 flex-col gap-3">
        <h2 className="text-lg font-semibold">Fila de triagens</h2>
        <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2 text-sm">
          {abas.map((a) => (
            <Link
              key={a.valor}
              href={a.valor === "PENDENTE" ? "/painel/triagem#fila" : `/painel/triagem?status=${a.valor}#fila`}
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
                item={{
                  id: t.id,
                  nome: t.nome,
                  telefone: t.telefone,
                  cep: t.cep,
                  cidade: t.cidade,
                  bairro: t.bairro,
                  motivo: t.motivo,
                  origem: t.origem,
                  status: t.status,
                  observacao: t.observacao,
                  enviadaPeloSite: t.enviadaPeloSite,
                  criadoEm: formatarData(t.criadoEm),
                  avaliadoEm: t.avaliadoEm ? formatarData(t.avaliadoEm) : null,
                  avaliadoPor: t.avaliadoPor?.nome ?? null,
                  localizacao: textoLocalizacao(t.cidade, t.bairro),
                  sitioDasMadres: ehSitioDasMadres(t),
                  pessoaId: t.pessoaId,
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
