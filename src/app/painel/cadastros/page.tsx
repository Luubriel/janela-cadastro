import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { SeloSitioDasMadres } from "@/components/selo-sitio-das-madres";
import type { Prisma } from "@/generated/prisma/client";
import { StatusInscricao, Turno } from "@/generated/prisma/enums";
import { buscarIdsPorTermo, COOKIE_BUSCA } from "@/lib/busca-cadastros";
import { exigirUsuario } from "@/lib/dal";
import { formatarData, idadeDe } from "@/lib/formatar";
import { ehSitioDasMadres } from "@/lib/localizacao";
import { prisma } from "@/lib/prisma";
import { nomeComSituacao } from "@/lib/programas";
import { listarProgramas } from "@/lib/programas-servidor";
import { ROTULO_STATUS_INSCRICAO, ROTULO_TURNO } from "@/lib/rotulos";
import { filtrarCadastros } from "./busca-actions";

export const metadata: Metadata = { title: "Cadastros" };

const POR_PAGINA = 25;

// Só o ADMIN vê estes botões; observações técnicas ficam em arquivo próprio e entram no backup.
const ARQUIVOS_EXPORTACAO: [string, string][] = [
  ["backup", "Exportar tudo (backup, ZIP)"],
  ["cadastros", "Cadastros (CSV)"],
  ["inscricoes", "Inscrições (CSV)"],
  ["triagens", "Triagens (CSV)"],
  ["consentimentos", "Consentimentos (CSV)"],
  ["familia", "Membros da família (CSV)"],
  ["observacoes", "Observações técnicas (CSV)"],
  ["programas", "Programas (CSV)"],
];

const ENDERECO = { cep: true, logradouro: true, bairro: true, cidade: true } satisfies Prisma.PessoaSelect;

/**
 * Ids de quem é do Sítio das Madres (a criança, pelo endereço do responsável). Filtra em memória para
 * usar a mesma regra do selo (sem acentos nem o prefixo "Rua"); o volume de cadastros da ONG é pequeno.
 */
async function idsDoSitioDasMadres() {
  const todas = await prisma.pessoa.findMany({
    select: { id: true, ...ENDERECO, responsavel: { select: ENDERECO } },
  });
  return todas.filter((p) => ehSitioDasMadres(p.responsavel ?? p)).map((p) => p.id);
}

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const doEnum = <T extends string>(valores: Record<string, T>, v: string): T | undefined =>
  Object.values(valores).find((x) => x === v);

export default async function PaginaCadastros({ searchParams }: PageProps<"/painel/cadastros">) {
  const usuario = await exigirUsuario();
  const sp = await searchParams;
  const ano = new Date().getFullYear();

  const excluido = primeiro(sp.excluido) === "1";
  // O termo vem do cookie curto gravado por `filtrarCadastros` (não da URL); `q=1` marca que há busca ativa.
  const busca =
    primeiro(sp.q) === "1" ? ((await cookies()).get(COOKIE_BUSCA)?.value ?? "").trim().slice(0, 100) : "";
  // O filtro lista todos os programas, inclusive os desativados (para consultar o histórico).
  const programas = await listarProgramas();
  const programa = programas.find((p) => p.id === primeiro(sp.programa))?.id;
  const status = doEnum(StatusInscricao, primeiro(sp.status));
  const turno = doEnum(Turno, primeiro(sp.turno));
  const paginaPedida = Math.max(1, Number.parseInt(primeiro(sp.pagina), 10) || 1);

  const soNisPendente = primeiro(sp.nis) === "pendente";

  const soSitioDasMadres = primeiro(sp.madres) === "1";

  // Os filtros de programa, status e turno valem para a mesma inscrição do ano atual.
  const filtroInscricao: Prisma.InscricaoWhereInput = { ano, programaId: programa, status, turno };
  const filtrandoInscricao = Boolean(programa || status || turno);

  const where: Prisma.PessoaWhereInput = {
    ...(busca ? { id: { in: await buscarIdsPorTermo(busca) } } : {}),
    ...(filtrandoInscricao ? { inscricoes: { some: filtroInscricao } } : {}),
    // NIS pendente (#48): a mesma regra do aviso da ficha (o próprio ou o de uma criança participante).
    ...(soNisPendente
      ? { anonimizadaEm: null, OR: [{ nis: null }, { criancas: { some: { nis: null, anonimizadaEm: null } } }] }
      : {}),
    // Sítio das Madres (#50). Dentro de AND para não substituir o filtro de ids da busca.
    ...(soSitioDasMadres ? { AND: { id: { in: await idsDoSitioDasMadres() } } } : {}),
  };

  const total = await prisma.pessoa.count({ where });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(paginaPedida, paginas);

  const pessoas = await prisma.pessoa.findMany({
    where,
    orderBy: [{ criadoEm: "desc" }, { id: "asc" }],
    skip: (pagina - 1) * POR_PAGINA,
    take: POR_PAGINA,
    select: {
      id: true,
      nomeCompleto: true,
      nomeSocial: true,
      dataNascimento: true,
      telefonePrincipal: true,
      criadoEm: true,
      nis: true,
      anonimizadaEm: true,
      ...ENDERECO,
      criancas: { where: { nis: null, anonimizadaEm: null }, select: { id: true }, take: 1 },
      // Criança participante: o contato e a autorização de imagem são os do responsável.
      responsavel: {
        select: {
          id: true,
          nomeCompleto: true,
          nomeSocial: true,
          telefonePrincipal: true,
          ...ENDERECO,
          consentimentos: {
            where: { tipo: "USO_IMAGEM" },
            orderBy: { aceitoEm: "desc" },
            take: 1,
            select: { aceito: true, revogadoEm: true },
          },
        },
      },
      inscricoes: { where: { ano }, select: { programa: { select: { id: true, nome: true } }, status: true, turno: true } },
      consentimentos: {
        where: { tipo: "USO_IMAGEM" },
        orderBy: { aceitoEm: "desc" },
        take: 1,
        select: { aceito: true, revogadoEm: true },
      },
    },
  });

  function href(extra: Record<string, string | number | undefined>) {
    const p = new URLSearchParams();
    const base = { q: busca ? "1" : undefined, programa, status, turno, nis: soNisPendente ? "pendente" : undefined, madres: soSitioDasMadres ? "1" : undefined, ...extra };
    for (const [k, v] of Object.entries(base)) if (v !== undefined && v !== "") p.set(k, String(v));
    const qs = p.toString();
    return qs ? `/painel/cadastros?${qs}` : "/painel/cadastros";
  }

  const temFiltro = Boolean(busca) || filtrandoInscricao || soNisPendente || soSitioDasMadres;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Cadastros</h1>
          <p className="text-gray-600">
            {total} {total === 1 ? "pessoa" : "pessoas"} · inscrições de {ano}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {usuario.papel === "ADMIN" && (
            <>
              <details className="relative">
                <summary className="cursor-pointer list-none rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium">
                  Exportar dados
                </summary>
                {/* Download por POST (formulário comum): um link externo não consegue disparar a exportação. */}
                <form
                  method="post"
                  action="/painel/cadastros/exportar"
                  className="absolute right-0 z-10 mt-1 flex w-64 flex-col gap-1 rounded-md border border-gray-200 bg-white p-2 shadow-md"
                >
                  {ARQUIVOS_EXPORTACAO.map(([arquivo, rotulo]) => (
                    <button
                      key={arquivo}
                      type="submit"
                      name="arquivo"
                      value={arquivo}
                      className="rounded px-3 py-2 text-left text-sm hover:bg-gray-100"
                    >
                      {rotulo}
                    </button>
                  ))}
                </form>
              </details>
            </>
          )}
          {/* Sem "Novo cadastro" avulso (#46): todo cadastro começa pela triagem. */}
          <Link href="/painel/triagem" className="botao-secundario inline-block">
            Cadastrar pela triagem
          </Link>
        </div>
      </div>

      {excluido && (
        <p role="status" className="rounded-md bg-sucesso-50 px-3 py-2 text-sm text-sucesso-800">
          Cadastro excluído definitivamente.
        </p>
      )}

      <form
        action={filtrarCadastros}
        className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Buscar por nome ou CPF
          <input
            type="search"
            name="busca"
            defaultValue={busca}
            maxLength={100}
            placeholder="Ex.: maria, joao, 123.456.789-09"
            className="campo font-normal"
          />
        </label>
        <Seletor
          nome="programa"
          rotulo="Programa"
          valor={programa}
          opcoes={Object.fromEntries(programas.map((p) => [p.id, nomeComSituacao(p)]))}
        />
        <Seletor nome="status" rotulo="Status" valor={status} opcoes={ROTULO_STATUS_INSCRICAO} />
        <Seletor nome="turno" rotulo="Turno" valor={turno} opcoes={ROTULO_TURNO} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:col-span-2 lg:col-span-5">
          <button type="submit" className="botao-primario">
            Filtrar
          </button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="nis"
              value="pendente"
              defaultChecked={soNisPendente}
              className="size-5 accent-marca-600"
            />
            Só com NIS pendente
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="madres"
              value="1"
              defaultChecked={soSitioDasMadres}
              className="size-5 accent-marca-600"
            />
            Sítio das Madres
          </label>
          {temFiltro && (
            <Link href="/painel/cadastros" className="text-sm text-marca-700 underline">
              Limpar filtros
            </Link>
          )}
        </div>
      </form>

      {pessoas.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-gray-600">
          {temFiltro ? "Nenhum cadastro encontrado com esses filtros." : "Ainda não há cadastros."}
        </p>
      ) : (
        <>
          <div id="resultados" className="scroll-mt-10 overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">Idade</th>
                  <th className="px-4 py-3 font-medium">Programa</th>
                  <th className="px-4 py-3 font-medium">Status em {ano}</th>
                  <th className="px-4 py-3 font-medium">Turno</th>
                  <th className="px-4 py-3 font-medium">Telefone</th>
                  <th className="px-4 py-3 font-medium">Cadastro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pessoas.map((p) => {
                  const imagem = (p.responsavel?.consentimentos ?? p.consentimentos)[0];
                  const semImagem = !imagem || !imagem.aceito || imagem.revogadoEm !== null;
                  return (
                    <tr key={p.id} className="align-top hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <Link href={`/painel/cadastros/${p.id}`} className="font-medium text-marca-700 underline">
                          {p.nomeSocial ?? p.nomeCompleto}
                        </Link>
                        {p.nomeSocial && <div className="text-xs text-gray-500">{p.nomeCompleto}</div>}
                        {p.responsavel && (
                          <span className="mt-1 block w-fit rounded bg-marca-50 px-2 py-0.5 text-xs font-medium text-marca-800">
                            Criança de {p.responsavel.nomeSocial ?? p.responsavel.nomeCompleto}
                          </span>
                        )}
                        {!p.anonimizadaEm && (!p.nis || p.criancas.length > 0) && (
                          <span className="mt-1 block w-fit rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                            NIS pendente
                          </span>
                        )}
                        {ehSitioDasMadres(p.responsavel ?? p) && <SeloSitioDasMadres className="mt-1 block" />}
                        {semImagem && (
                          <span className="mt-1 block w-fit rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            Sem autorização de imagem
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{idadeDe(p.dataNascimento)}</td>
                      <Celulas inscricoes={p.inscricoes} ano={ano} />
                      <td className="whitespace-nowrap px-4 py-3">
                        {p.responsavel ? p.responsavel.telefonePrincipal : p.telefonePrincipal}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{formatarData(p.criadoEm)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {paginas > 1 && (
            <nav aria-label="Paginação" className="flex items-center justify-between text-sm">
              {pagina > 1 ? (
                <Link href={`${href({ pagina: pagina - 1 })}#resultados`} className="rounded-md border border-gray-300 bg-white px-3 py-2">
                  ← Anterior
                </Link>
              ) : (
                <span />
              )}
              <span className="text-gray-600">
                Página {pagina} de {paginas}
              </span>
              {pagina < paginas ? (
                <Link href={`${href({ pagina: pagina + 1 })}#resultados`} className="rounded-md border border-gray-300 bg-white px-3 py-2">
                  Próxima →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

type InscricaoLinha = { programa: { id: string; nome: string }; status: StatusInscricao; turno: Turno | null };

/** Programa, status e turno: uma linha por inscrição do ano (quase sempre só uma). */
function Celulas({ inscricoes, ano }: { inscricoes: InscricaoLinha[]; ano: number }) {
  if (inscricoes.length === 0) {
    return (
      <td colSpan={3} className="px-4 py-3 text-gray-500">
        Sem inscrição em {ano}
      </td>
    );
  }
  const coluna = (f: (i: InscricaoLinha) => string) => (
    <td className="px-4 py-3">
      {inscricoes.map((i) => (
        <div key={i.programa.id}>{f(i)}</div>
      ))}
    </td>
  );
  return (
    <>
      {coluna((i) => i.programa.nome)}
      {coluna((i) => ROTULO_STATUS_INSCRICAO[i.status])}
      {coluna((i) => (i.turno ? ROTULO_TURNO[i.turno] : "—"))}
    </>
  );
}

function Seletor({
  nome,
  rotulo,
  valor,
  opcoes,
}: {
  nome: string;
  rotulo: string;
  valor: string | undefined;
  opcoes: Record<string, string>;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {rotulo}
      <select name={nome} defaultValue={valor ?? ""} className="campo font-normal">
        <option value="">Todos</option>
        {Object.entries(opcoes).map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );
}
