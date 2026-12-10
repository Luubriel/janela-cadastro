import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { registrarLog } from "@/lib/auditoria";
import { hojeISO } from "@/lib/cadastro";
import { exigirUsuario } from "@/lib/dal";
import { formatarData } from "@/lib/formatar";
import { camposParaGF } from "@/lib/gerando-falcoes";
import { prisma } from "@/lib/prisma";
import {
  AVISO_GENERO_NAO_INFORMADO,
  AVISO_SEM_GERANDO_FALCOES,
  CODIGO_DECOLAGEM,
  podeLancarNaGerandoFalcoes,
} from "@/lib/programas";
import { marcarGerandoFalcoes } from "../actions";
import { FormGerandoFalcoes } from "../controles";
import { ListaCopiar } from "./copiar";

export const metadata: Metadata = { title: "Resumo para a Gerando Falcões" };

export default async function PaginaResumoGF({ params }: PageProps<"/painel/cadastros/[id]/gerando-falcoes">) {
  const usuario = await exigirUsuario();
  const { id } = await params;

  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      membrosFamilia: { orderBy: { nome: "asc" } },
      // A parceria com a Gerando Falcões é das participantes do Decolagem (ver `programas.ts`).
      inscricoes: { where: { programa: { codigo: CODIGO_DECOLAGEM } }, orderBy: { ano: "desc" }, take: 1 },
    },
  });
  if (!pessoa || pessoa.inscricoes.length === 0) notFound();

  // Endereço aberto direto (favorito, link antigo): sem resumo para quem não é lançada na GF (#54).
  if (!podeLancarNaGerandoFalcoes(pessoa.identidadeGenero)) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Link href={`/painel/cadastros/${pessoa.id}`} className="text-sm text-marca-700 underline">
          ← Voltar para a ficha
        </Link>
        <h1 className="text-2xl font-semibold">Resumo para a Gerando Falcões</h1>
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {AVISO_SEM_GERANDO_FALCOES}
        </p>
      </div>
    );
  }

  await registrarLog(usuario.id, "VER_RESUMO_GF", "Pessoa", pessoa.id);

  const inscricao = pessoa.inscricoes[0];
  const lancada = inscricao.cadastradaGerandoFalcoesEm;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div>
        <Link href={`/painel/cadastros/${pessoa.id}`} className="text-sm text-marca-700 underline">
          ← Voltar para a ficha
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Resumo para a Gerando Falcões</h1>
        <p className="text-sm text-gray-600">
          {pessoa.nomeSocial ?? pessoa.nomeCompleto} · use os botões para copiar cada campo e colar no sistema deles.
        </p>
      </div>

      {pessoa.identidadeGenero === null && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {AVISO_GENERO_NAO_INFORMADO}
        </p>
      )}

      <ListaCopiar campos={camposParaGF(pessoa)} />

      <section className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="font-semibold">Lançamento na Gerando Falcões ({inscricao.ano})</h2>
        <p className="text-sm">
          {lancada ? (
            <strong>Lançada em {formatarData(lancada)}</strong>
          ) : (
            <span className="text-gray-600">Ainda não lançada.</span>
          )}
        </p>
        <FormGerandoFalcoes
          inscricaoId={inscricao.id}
          dataAtual={lancada ? lancada.toISOString().slice(0, 10) : null}
          hoje={hojeISO()}
          acao={marcarGerandoFalcoes}
        />
      </section>
    </div>
  );
}
