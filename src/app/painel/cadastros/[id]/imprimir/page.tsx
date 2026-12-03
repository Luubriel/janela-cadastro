import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { FichaImpressa } from "@/components/ficha-impressa";
import { registrarLog } from "@/lib/auditoria";
import { pessoaParaDados } from "@/lib/cadastro-ficha";
import { exigirUsuario, podeVerObservacoes } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { ROTULO_STATUS_INSCRICAO, ROTULO_TURNO } from "@/lib/rotulos";

export const metadata: Metadata = { title: "Imprimir ficha" };

// Versão para papel da ficha do responsável (#21), com as crianças participantes, os termos aceitos e as
// assinaturas. Observações técnicas e motivo da procura só entram com a opção explícita (?sigilosos=1).
export default async function PaginaImprimirFicha({ params, searchParams }: PageProps<"/painel/cadastros/[id]/imprimir">) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const { sigilosos } = await searchParams;
  const incluirSigilosos = sigilosos === "1" && podeVerObservacoes(usuario);

  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      membrosFamilia: {
        orderBy: { nome: "asc" },
        include: {
          crianca: {
            include: {
              inscricoes: { orderBy: [{ ano: "desc" }], include: { programa: { select: { nome: true } } } },
            },
          },
        },
      },
      inscricoes: { orderBy: [{ ano: "desc" }], include: { programa: { select: { nome: true } } } },
      consentimentos: { orderBy: { aceitoEm: "desc" } },
    },
  });
  if (!pessoa) notFound();
  // A ficha impressa é a do responsável; a da criança leva para a dele.
  if (pessoa.responsavelId) redirect(`/painel/cadastros/${pessoa.responsavelId}/imprimir`);
  if (pessoa.anonimizadaEm) redirect(`/painel/cadastros/${pessoa.id}`);

  // Último registro de cada termo (a lista vem do mais recente para o mais antigo).
  const consentimentos = (["CONDICIONALIDADES", "DADOS_SENSIVEIS", "USO_IMAGEM"] as const).flatMap((tipo) => {
    const c = pessoa.consentimentos.find((x) => x.tipo === tipo);
    return c ? [c] : [];
  });
  const sensiveis = consentimentos.find((c) => c.tipo === "DADOS_SENSIVEIS");
  const sensiveisAceito = Boolean(sensiveis?.aceito && !sensiveis.revogadoEm);

  const dados = pessoaParaDados(pessoa, sensiveisAceito);
  // Sem a opção, o motivo da procura nem chega ao componente.
  if (!incluirSigilosos) {
    dados.membros = dados.membros.map((m) => ({ ...m, motivoProcura: [], motivoProcuraOutro: "" }));
  }

  const descricao = (i: { programa: { nome: string }; ano: number; status: keyof typeof ROTULO_STATUS_INSCRICAO; turno: keyof typeof ROTULO_TURNO | null }) =>
    `${i.programa.nome} ${i.ano} · ${ROTULO_STATUS_INSCRICAO[i.status]}${i.turno ? ` · turno: ${ROTULO_TURNO[i.turno]}` : ""}`;
  const inscricoes = [
    ...pessoa.inscricoes.map((i) => ({ pessoa: pessoa.nomeCompleto, descricao: descricao(i) })),
    ...pessoa.membrosFamilia.flatMap((m) =>
      (m.crianca?.inscricoes ?? []).map((i) => ({ pessoa: m.crianca!.nomeCompleto, descricao: descricao(i) })),
    ),
  ];

  const observacoes = incluirSigilosos
    ? (
        await prisma.observacaoTecnica.findMany({
          where: { pessoaId: pessoa.id },
          orderBy: { criadoEm: "asc" },
          include: { autor: { select: { nome: true } } },
        })
      ).map((o) => ({ texto: o.texto, autor: o.autor.nome, criadoEm: o.criadoEm }))
    : [];

  // Uma linha por abertura da versão de impressão; a ação diz se os dados sigilosos foram incluídos.
  await registrarLog(usuario.id, incluirSigilosos ? "IMPRIMIR_FICHA_SIGILOSOS" : "IMPRIMIR_FICHA", "Pessoa", pessoa.id);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 print:hidden">
        <Link href={`/painel/cadastros/${pessoa.id}`} className="text-sm text-marca-700 underline">
          ← Voltar para a ficha
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Imprimir ficha</h1>
            <p className="text-gray-600">{pessoa.nomeSocial ?? pessoa.nomeCompleto} · papel A4</p>
          </div>
          <BotaoImprimir />
        </div>
        {podeVerObservacoes(usuario) && (
          <form method="get" className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-4">
            <label className="flex items-start gap-2 font-medium">
              <input
                type="checkbox"
                name="sigilosos"
                value="1"
                defaultChecked={incluirSigilosos}
                className="mt-1 size-5 accent-marca-600"
              />
              Incluir informações sigilosas (observações técnicas e motivo da procura)
            </label>
            <p className="text-sm text-gray-600">
              Por padrão elas não vão para o papel. Só inclua se for mesmo necessário: o papel não tem senha nem
              registro de quem leu. Não deixe a folha na impressora, guarde em local trancado e destrua (picote) quando
              não precisar mais. A impressão fica registrada no log.
            </p>
            <button type="submit" className="botao-secundario w-fit">
              Atualizar a folha
            </button>
          </form>
        )}
        {incluirSigilosos && (
          <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Esta folha inclui informações sigilosas. Cuidado com o papel impresso.
          </p>
        )}
      </div>
      <FichaImpressa
        dados={dados}
        impressaEm={new Date()}
        impressaPor={usuario.nome}
        sensiveisAceito={sensiveisAceito}
        incluirSigilosos={incluirSigilosos}
        consentimentos={consentimentos}
        inscricoes={inscricoes}
        observacoes={observacoes}
      />
    </div>
  );
}
