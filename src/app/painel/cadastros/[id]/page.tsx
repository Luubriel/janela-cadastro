import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeloSitioDasMadres } from "@/components/selo-sitio-das-madres";
import { ehSitioDasMadres } from "@/lib/localizacao";
import { AvisoNisPendente } from "@/components/aviso-nis";
import { hojeISO, nisPendentes } from "@/lib/cadastro";
import { registrarLog } from "@/lib/auditoria";
import { exigirUsuario, podeVerObservacoes } from "@/lib/dal";
import { MAX_OBSERVACAO } from "@/lib/observacoes";
import { buscarPossiveisDuplicados, cpfFoiEmConflito, type PossivelDuplicado } from "@/lib/duplicidade";
import { isoDeDataUtc } from "@/lib/faixa-etaria";
import { formatarData, formatarDataHora, formatarDataUtc, idadeDe } from "@/lib/formatar";
import { prisma } from "@/lib/prisma";
import {
  DOCUMENTOS,
  ROTULO_BENEFICIO,
  ROTULO_ESCOLARIDADE,
  ROTULO_ESTADO_CIVIL,
  ROTULO_ETNIA,
  ROTULO_GRUPO,
  ROTULO_IDENTIDADE_GENERO,
  ROTULO_INSTALACAO,
  ROTULO_MORADIA,
  ROTULO_PERIODO_ESCOLAR,
  ROTULO_REDE_APOIO,
  ROTULO_SIM_NAO,
  ROTULO_STATUS_INSCRICAO,
  ROTULO_TIPO_CONSENTIMENTO,
  ROTULO_TRANSPORTE,
  ROTULO_TURNO,
  dicaTurnoPorPeriodoEscolar,
} from "@/lib/rotulos";
import {
  ehScfv,
  foraDaFaixaScfv,
  mensagemForaDaFaixaScfv,
  pendenciasCriancaScfv,
  rotulosMotivoProcura,
  usaTurno,
} from "@/lib/programa-scfv";
import {
  AVISO_GENERO_NAO_INFORMADO,
  AVISO_SEM_GERANDO_FALCOES,
  ehDecolagem,
  podeLancarNaGerandoFalcoes,
} from "@/lib/programas";
import { listarProgramas } from "@/lib/programas-servidor";
import {
  ativarInscricao,
  criarInscricao,
  desligarInscricao,
  concederDadosSensiveis,
  marcarGerandoFalcoes,
  revogarDadosSensiveis,
  revogarUsoImagem,
  trocarTurno,
} from "./actions";
import {
  FormAcao,
  FormAtivar,
  FormConcederSensiveis,
  FormGerandoFalcoes,
  FormInscreverScfv,
  FormNovaInscricao,
  FormTrocarTurno,
} from "./controles";
import { FormExcluir } from "./form-excluir";
import { criarObservacao } from "./observacoes-actions";

export const metadata: Metadata = { title: "Ficha" };

const moeda = (v: { toNumber: () => number } | null) =>
  v === null ? null : v.toNumber().toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const imagemAutorizada = (c: { aceito: boolean; revogadoEm: Date | null } | undefined) =>
  Boolean(c && c.aceito && !c.revogadoEm);
const simNao = (v: boolean | null) => (v === null ? null : v ? "Sim" : "Não");
const lista = (valores: string[], rotulos: Record<string, string>, outros?: string | null) =>
  valores.length === 0
    ? null
    : valores.map((c) => (c === "OUTROS" && outros ? `${rotulos[c]}: ${outros}` : (rotulos[c] ?? c))).join(", ");

export default async function PaginaFicha({ params, searchParams }: PageProps<"/painel/cadastros/[id]">) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const { editado, anonimizado } = await searchParams;

  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      membrosFamilia: { orderBy: { nome: "asc" } },
      // Criança participante: o responsável (contato, endereço e a autorização de imagem, que vale para ela).
      responsavel: {
        select: {
          id: true,
          nomeCompleto: true,
          nomeSocial: true,
          telefonePrincipal: true,
          principalWhatsapp: true,
          logradouro: true,
          numero: true,
          complemento: true,
          bairro: true,
          cidade: true,
          uf: true,
          cep: true,
          crasReferencia: true,
          ubsReferencia: true,
          consentimentos: { orderBy: { aceitoEm: "desc" } },
        },
      },
      // Responsável: as crianças participantes, com escola, turnos e inscrições. O motivo da procura vem só
      // para conferir se os dados estão completos (não é exibido aqui).
      criancas: {
        orderBy: { dataNascimento: "asc" },
        select: {
          id: true,
          nomeCompleto: true,
          dataNascimento: true,
          anonimizadaEm: true,
          responsavelId: true,
          escola: true,
          serie: true,
          periodoEscolar: true,
          turnoDesejado: true,
          nis: true,
          motivoProcura: true,
          motivoProcuraOutro: true,
          inscricoes: {
            orderBy: [{ ano: "desc" }, { criadoEm: "desc" }],
            select: { id: true, ano: true, status: true, turno: true, programa: { select: { id: true, nome: true, codigo: true } } },
          },
        },
      },
      inscricoes: {
        orderBy: [{ ano: "desc" }, { criadoEm: "desc" }],
        include: {
          aprovadoPor: { select: { nome: true } },
          programa: { select: { id: true, nome: true, codigo: true, ativo: true } },
        },
      },
      consentimentos: { orderBy: { aceitoEm: "desc" } },
    },
  });
  if (!pessoa) notFound();

  // Observações técnicas: todos os usuários logados (Administrador e Colaborador, #40).
  const verObservacoes = podeVerObservacoes(usuario);
  const observacoes = verObservacoes
    ? await prisma.observacaoTecnica.findMany({
        where: { pessoaId: pessoa.id },
        orderBy: { criadoEm: "desc" },
        include: { autor: { select: { nome: true } } },
      })
    : [];
  if (observacoes.length > 0) await registrarAberturaDeObservacoes(usuario.id, pessoa.id);

  // Alerta de possível duplicidade (mesmo nome + nascimento) na hora de inscrever (#53): aparece junto do
  // formulário de inscrição, o da própria pessoa e o de cada criança em "Inscrever no SCFV".
  const [duplicados, cpfConflito] = await Promise.all([
    buscarPossiveisDuplicados(pessoa.id),
    cpfFoiEmConflito(pessoa.id),
  ]);
  const duplicadosDasCriancas = new Map(
    await Promise.all(pessoa.criancas.map(async (c) => [c.id, await buscarPossiveisDuplicados(c.id)] as const)),
  );

  // Programas ativos, para "Inscrever em outro programa ou ano".
  const programasAtivos = await listarProgramas({ somenteAtivos: true });
  const scfvAtivo = programasAtivos.find((p) => ehScfv(p));

  const responsavel = pessoa.responsavel;
  const ehCrianca = pessoa.responsavelId !== null;
  // A criança não tem endereço próprio: o selo vem do endereço do responsável (#50).
  const sitioDasMadres = ehSitioDasMadres(responsavel ?? pessoa);
  // Motivo da procura (dado muito sensível de criança): só aqui, e o acesso fica no log.
  if (ehCrianca && pessoa.motivoProcura.length > 0) {
    await registrarLog(usuario.id, "VER_MOTIVO_PROCURA", "Pessoa", pessoa.id);
  }

  const anonimizada = pessoa.anonimizadaEm !== null;
  const hoje = hojeISO();
  // NIS semi-obrigatório (#48): na ficha do responsável, o da família e o das crianças; na da criança, o dela.
  const semNis = anonimizada
    ? []
    : nisPendentes(
        ehCrianca ? null : pessoa,
        (ehCrianca ? [pessoa] : pessoa.criancas.filter((c) => !c.anonimizadaEm)).map((c) => ({
          nome: c.nomeCompleto,
          nis: c.nis,
        })),
      );
  // Links "Editar ..." de cada seção (#52): a ficha editada é sempre a do responsável.
  const editar = (etapa: number, rotulo: string) =>
    anonimizada
      ? undefined
      : { href: `/painel/cadastros/${responsavel?.id ?? pessoa.id}/editar?etapa=${etapa}`, rotulo };
  const anoAtual = new Date().getFullYear();
  const imagemAtual = pessoa.consentimentos.find((c) => c.tipo === "USO_IMAGEM");
  const imagemVigente = imagemAutorizada(imagemAtual);
  const sensiveis = pessoa.consentimentos.find((c) => c.tipo === "DADOS_SENSIVEIS");
  const mostraSensiveis = sensiveis?.aceito && !sensiveis.revogadoEm;

  const endereco = [
    [pessoa.logradouro, pessoa.numero].filter(Boolean).join(", "),
    pessoa.complemento,
    pessoa.bairro,
    [pessoa.cidade, pessoa.uf].filter(Boolean).join("/"),
    pessoa.cep,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div>
        <Link href="/painel/cadastros" className="text-sm text-marca-700 underline">
          ← Cadastros
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{pessoa.nomeSocial ?? pessoa.nomeCompleto}</h1>
            {pessoa.nomeSocial && <p className="text-gray-600">Nome completo: {pessoa.nomeCompleto}</p>}
            <p className="text-gray-600">
              {idadeDe(pessoa.dataNascimento)} anos · cadastrada em {formatarData(pessoa.criadoEm)} (
              {pessoa.origemCadastro === "CONVITE" ? "pelo link" : "pela equipe"})
            </p>
            {sitioDasMadres && <SeloSitioDasMadres className="mt-1 block" />}
            {responsavel && (
              <p className="mt-1 w-fit rounded bg-marca-50 px-2 py-0.5 text-sm font-medium text-marca-800">
                Criança de{" "}
                <Link href={`/painel/cadastros/${responsavel.id}`} className="underline">
                  {responsavel.nomeSocial ?? responsavel.nomeCompleto}
                </Link>
              </p>
            )}
          </div>
          {!anonimizada && (
            <div className="flex flex-wrap gap-2">
              {!responsavel && (
                <Link href={`/painel/cadastros/${pessoa.id}/imprimir`} className="botao-secundario">
                  Imprimir ficha
                </Link>
              )}
              <Link
                href={`/painel/cadastros/${responsavel ? responsavel.id : pessoa.id}/editar`}
                className="botao-primario inline-block"
              >
                {responsavel ? "Editar na ficha do responsável" : "Editar ficha"}
              </Link>
            </div>
          )}
        </div>
        {pessoa.anonimizadaEm && (
          <p role="status" className="mt-3 rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-700">
            {anonimizado ? "Cadastro anonimizado. " : ""}Os dados pessoais desta ficha foram apagados em{" "}
            {formatarData(pessoa.anonimizadaEm)}; restam só as inscrições e dados gerais para estatística.
          </p>
        )}
        {semNis.length > 0 && (
          <div className="mt-3">
            <AvisoNisPendente faltam={semNis} />
          </div>
        )}
        {editado && (
          <p role="status" className="mt-3 rounded-md bg-sucesso-50 px-3 py-2 text-sm text-sucesso-800">
            Ficha atualizada.
          </p>
        )}
      </div>

      <Secao titulo="Inscrições">
        {pessoa.inscricoes.length === 0 && <p className="text-sm text-gray-600">Nenhuma inscrição.</p>}
        <ul className="flex flex-col gap-3">
          {pessoa.inscricoes.map((i) => {
            const scfv = usaTurno(i.programa);
            const gf = i.cadastradaGerandoFalcoesEm;
            return (
              <li key={i.id} className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {i.programa.nome} · {i.ano}
                  </span>
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-sm font-medium">
                    {ROTULO_STATUS_INSCRICAO[i.status]}
                  </span>
                  {i.turno && <span className="text-sm text-gray-600">Turno: {ROTULO_TURNO[i.turno]}</span>}
                </div>
                {i.aprovadoEm && (
                  <p className="text-sm text-gray-600">
                    Ativada por {i.aprovadoPor?.nome ?? "—"} em {formatarDataHora(i.aprovadoEm)}
                  </p>
                )}
                {!i.programa.ativo && (
                  <p className="text-sm text-gray-600">O programa {i.programa.nome} está desativado.</p>
                )}

                {/* SCFV: faixa etária é só aviso; a equipe decide se ativa (ver `programa-scfv.ts`). */}
                {scfv && i.status !== "ATIVA" && foraDaFaixaScfv(isoDeDataUtc(pessoa.dataNascimento)) && (
                  <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    {mensagemForaDaFaixaScfv(idadeDe(pessoa.dataNascimento))} É só um aviso: confira se a data de
                    nascimento é da criança e corrija a ficha, se for o caso.
                  </p>
                )}

                {i.status !== "ATIVA" && (
                  <FormAtivar
                    key={i.status}
                    inscricaoId={i.id}
                    turno={scfv}
                    reativar={i.status === "DESLIGADA"}
                    acao={ativarInscricao}
                    dicaTurno={dicaTurnoPorPeriodoEscolar(pessoa.periodoEscolar)}
                    turnoSugerido={pessoa.turnoDesejado}
                    rotulo={i.status === "DESLIGADA" ? "Reativar" : "Ativar"}
                  />
                )}
                {i.status === "ATIVA" && scfv && !i.turno && (
                  <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Esta inscrição está ativa, mas sem turno. Escolha o turno.
                  </p>
                )}
                {i.status === "ATIVA" && scfv && (
                  <FormTrocarTurno
                    key={i.turno ?? "sem-turno"}
                    inscricaoId={i.id}
                    turnoAtual={i.turno}
                    acao={trocarTurno}
                    dicaTurno={dicaTurnoPorPeriodoEscolar(pessoa.periodoEscolar)}
                    turnoSugerido={pessoa.turnoDesejado}
                  />
                )}
                {i.status !== "DESLIGADA" && (
                  <FormAcao
                    acao={desligarInscricao}
                    rotulo="Desligar inscrição"
                    tipo="perigo"
                    confirmar="Desligar esta inscrição?"
                  >
                    <input type="hidden" name="inscricaoId" value={i.id} />
                  </FormAcao>
                )}

                {ehDecolagem(i.programa) && (
                  <div className="flex flex-col gap-2 border-t border-gray-100 pt-3">
                    {!podeLancarNaGerandoFalcoes(pessoa.identidadeGenero) && (
                      <p className="text-sm text-gray-600">{AVISO_SEM_GERANDO_FALCOES}</p>
                    )}
                    {pessoa.identidadeGenero === null && (
                      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{AVISO_GENERO_NAO_INFORMADO}</p>
                    )}
                    {/* Uma marcação antiga continua visível (e pode ser desfeita) mesmo sem o resumo. */}
                    {(podeLancarNaGerandoFalcoes(pessoa.identidadeGenero) || gf) && (
                      <p className="text-sm">
                        Gerando Falcões:{" "}
                        {gf ? (
                          <strong>lançada em {formatarData(gf)}</strong>
                        ) : (
                          <span className="text-gray-600">ainda não lançada</span>
                        )}
                      </p>
                    )}
                    {podeLancarNaGerandoFalcoes(pessoa.identidadeGenero) && (
                      <Link
                        href={`/painel/cadastros/${pessoa.id}/gerando-falcoes`}
                        className="w-fit text-sm text-marca-700 underline"
                      >
                        Resumo para a Gerando Falcões
                      </Link>
                    )}
                    {(podeLancarNaGerandoFalcoes(pessoa.identidadeGenero) || gf) && (
                      <FormGerandoFalcoes
                        inscricaoId={i.id}
                        dataAtual={gf ? gf.toISOString().slice(0, 10) : null}
                        hoje={hoje}
                        acao={marcarGerandoFalcoes}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-2 border-t border-gray-100 pt-3">
          <h3 className="mb-2 text-sm font-semibold">Inscrever em outro programa ou ano</h3>
          {!anonimizada && <AvisosAntesDeInscrever duplicados={duplicados} cpfConflito={cpfConflito} />}
          <FormNovaInscricao
            pessoaId={pessoa.id}
            anos={[anoAtual, anoAtual + 1]}
            programas={programasAtivos}
            acao={criarInscricao}
            dicaTurno={dicaTurnoPorPeriodoEscolar(pessoa.periodoEscolar)}
            turnoSugerido={pessoa.turnoDesejado}
            avisoScfv={
              ehCrianca && foraDaFaixaScfv(isoDeDataUtc(pessoa.dataNascimento))
                ? `${mensagemForaDaFaixaScfv(idadeDe(pessoa.dataNascimento))} É só um aviso: confira a data de nascimento.`
                : null
            }
          />
        </div>
      </Secao>

      {!ehCrianca && (pessoa.criancas.length > 0 || !anonimizada) && (
        <Secao titulo="Crianças participantes" editar={editar(2, "Editar composição familiar")}>
          {pessoa.criancas.length === 0 ? (
            <p className="text-sm text-gray-600">
              Nenhuma criança marcada para participar das atividades. Para inscrever no SCFV, edite a ficha e marque, na
              composição familiar, a criança que vai participar.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {pessoa.criancas.map((c) => {
                const faltam = pendenciasCriancaScfv(c);
                const temScfvNoAno = c.inscricoes.some((i) => ehScfv(i.programa) && i.ano === anoAtual);
                return (
                  <li key={c.id} className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <Link href={`/painel/cadastros/${c.id}`} className="font-semibold text-marca-700 underline">
                        {c.nomeCompleto}
                      </Link>
                      <span className="text-sm text-gray-600">{idadeDe(c.dataNascimento)} anos</span>
                    </div>
                    {!c.anonimizadaEm && (
                      <p className="text-sm text-gray-700">
                        {[
                          [c.escola, c.serie].filter(Boolean).join(" · "),
                          c.periodoEscolar && `escola: ${ROTULO_PERIODO_ESCOLAR[c.periodoEscolar]}`,
                          c.turnoDesejado && `turno desejado na ONG: ${ROTULO_TURNO[c.turnoDesejado]}`,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Sem dados da escola."}
                      </p>
                    )}
                    {foraDaFaixaScfv(isoDeDataUtc(c.dataNascimento)) && (
                      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                        {mensagemForaDaFaixaScfv(idadeDe(c.dataNascimento))} É só um aviso.
                      </p>
                    )}
                    {c.inscricoes.length === 0 ? (
                      <p className="text-sm text-gray-600">Sem inscrição.</p>
                    ) : (
                      <ul className="text-sm">
                        {c.inscricoes.map((i) => (
                          <li key={i.id}>
                            {i.programa.nome} · {i.ano} · {ROTULO_STATUS_INSCRICAO[i.status]}
                            {i.turno ? ` · turno: ${ROTULO_TURNO[i.turno]}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                    {!c.anonimizadaEm && scfvAtivo && !temScfvNoAno && (
                      faltam.length > 0 ? (
                        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                          Para inscrever no {scfvAtivo.nome}, complete os dados da criança ({faltam.join(", ")}) em
                          Editar ficha.
                        </p>
                      ) : (
                        <>
                          <AvisosAntesDeInscrever duplicados={duplicadosDasCriancas.get(c.id) ?? []} />
                          <FormInscreverScfv
                            criancaId={c.id}
                            programaId={scfvAtivo.id}
                            anos={[anoAtual, anoAtual + 1]}
                            acao={criarInscricao}
                            dicaTurno={dicaTurnoPorPeriodoEscolar(c.periodoEscolar)}
                            turnoSugerido={c.turnoDesejado}
                          />
                        </>
                      )
                    )}
                    {!c.anonimizadaEm && c.inscricoes.some((i) => i.status === "LISTA_ESPERA") && (
                      <Link href={`/painel/cadastros/${c.id}`} className="w-fit text-sm text-marca-700 underline">
                        Ativar na ficha da criança
                      </Link>
                    )}
                    {!c.anonimizadaEm && c.inscricoes.some((i) => usaTurno(i.programa) && i.status === "ATIVA" && !i.turno) && (
                      <Link href={`/painel/cadastros/${c.id}`} className="w-fit text-sm text-marca-700 underline">
                        Escolher o turno na ficha da criança
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      )}

      {ehCrianca ? (
        <>
          <Secao titulo="Dados da criança" editar={editar(2, "Editar dados da criança")}>
            <Dados>
              <Item rotulo="Data de nascimento">{formatarDataUtc(pessoa.dataNascimento)}</Item>
              <Item rotulo="NIS da criança">{pessoa.nis}</Item>
              <Item rotulo="Escola">{pessoa.escola}</Item>
              <Item rotulo="Série/ano">{pessoa.serie}</Item>
              <Item rotulo="Turno/horário da escola">
                {pessoa.periodoEscolar && ROTULO_PERIODO_ESCOLAR[pessoa.periodoEscolar]}
              </Item>
              <Item rotulo="Turno desejado na ONG">{pessoa.turnoDesejado && ROTULO_TURNO[pessoa.turnoDesejado]}</Item>
              <Item rotulo="Condição de saúde ou alergia" largo>
                {[simNao(pessoa.condicaoSaude), pessoa.condicaoSaudeQual].filter(Boolean).join(" · ")}
              </Item>
              <Item rotulo="Motivo da procura (sigiloso)" largo>
                {pessoa.motivoProcura.length > 0 && (
                  <ul className="list-disc pl-5">
                    {rotulosMotivoProcura(pessoa.motivoProcura, pessoa.motivoProcuraOutro).map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
              </Item>
            </Dados>
            <p className="text-xs text-gray-500">
              O motivo da procura é dado sigiloso: aparece só nesta ficha, para a equipe, e cada acesso fica registrado.
            </p>
          </Secao>

          {responsavel && (
            <Secao titulo="Responsável">
              <Dados>
                <Item rotulo="Nome">
                  <Link href={`/painel/cadastros/${responsavel.id}`} className="text-marca-700 underline">
                    {responsavel.nomeSocial ?? responsavel.nomeCompleto}
                  </Link>
                </Item>
                <Item rotulo="Telefone">
                  {responsavel.telefonePrincipal &&
                    `${responsavel.telefonePrincipal}${responsavel.principalWhatsapp ? " (WhatsApp)" : ""}`}
                </Item>
                <Item rotulo="Endereço" largo>
                  {[
                    [responsavel.logradouro, responsavel.numero].filter(Boolean).join(", "),
                    responsavel.complemento,
                    responsavel.bairro,
                    [responsavel.cidade, responsavel.uf].filter(Boolean).join("/"),
                    responsavel.cep,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Item>
                <Item rotulo="CRAS de referência">{responsavel.crasReferencia}</Item>
                <Item rotulo="UBS de referência">{responsavel.ubsReferencia}</Item>
                <Item rotulo="Uso de imagem" largo>
                  {imagemAutorizada(responsavel.consentimentos.find((c) => c.tipo === "USO_IMAGEM"))
                    ? "Autorizado pelo responsável (vale para a criança)."
                    : "Sem autorização do responsável."}
                </Item>
              </Dados>
              <p className="text-xs text-gray-500">
                Os termos (condicionalidades, dados sensíveis e uso de imagem) são aceitos pelo responsável e ficam na
                ficha dele.
              </p>
            </Secao>
          )}
        </>
      ) : (
        <>
      <Secao titulo="Identificação" editar={editar(1, "Editar identificação")}>
        <Dados>
          <Item rotulo="Telefone">
            {pessoa.telefonePrincipal && (
              <>
                {pessoa.telefonePrincipal}
                {pessoa.principalWhatsapp ? " (WhatsApp)" : ""}
                {pessoa.telefoneSecundario ? ` · ${pessoa.telefoneSecundario}` : ""}
              </>
            )}
          </Item>
          <Item rotulo="E-mail">{pessoa.email}</Item>
          <Item rotulo="Endereço" largo>
            {endereco}
          </Item>
          <Item rotulo="Data de nascimento">{formatarDataUtc(pessoa.dataNascimento)}</Item>
          <Item rotulo="Cidade onde nasceu">{pessoa.cidadeNascimento}</Item>
          <Item rotulo="CPF">{pessoa.cpf}</Item>
          <Item rotulo="RG">{pessoa.rg}</Item>
          <Item rotulo="Escolaridade">{pessoa.escolaridade && ROTULO_ESCOLARIDADE[pessoa.escolaridade]}</Item>
          <Item rotulo="Estado civil">{pessoa.estadoCivil && ROTULO_ESTADO_CIVIL[pessoa.estadoCivil]}</Item>
          <Item rotulo="Identidade de gênero">
            {pessoa.identidadeGenero && ROTULO_IDENTIDADE_GENERO[pessoa.identidadeGenero]}
          </Item>
          <Item rotulo="Etnia">{pessoa.etnia && ROTULO_ETNIA[pessoa.etnia]}</Item>
          <Item rotulo="Trabalha">
            {[simNao(pessoa.trabalha), pessoa.ocupacao].filter(Boolean).join(" · ")}
          </Item>
          <Item rotulo="NIS da família">{pessoa.nis}</Item>
        </Dados>
      </Secao>

      <Secao titulo="Composição familiar" editar={editar(2, "Editar composição familiar")}>
        {pessoa.membrosFamilia.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-gray-600">
                <tr>
                  <th className="py-1 pr-3 font-medium">Nome</th>
                  <th className="py-1 pr-3 font-medium">Parentesco</th>
                  <th className="py-1 pr-3 font-medium">Idade</th>
                  <th className="py-1 pr-3 font-medium">Trabalha</th>
                  <th className="py-1 font-medium">Participa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pessoa.membrosFamilia.map((m) => (
                  <tr key={m.id}>
                    <td className="py-1 pr-3">{m.nome}</td>
                    <td className="py-1 pr-3">{m.parentesco}</td>
                    <td className="py-1 pr-3">{m.dataNascimento ? idadeDe(m.dataNascimento) : "—"}</td>
                    <td className="py-1 pr-3">{simNao(m.trabalha) ?? "—"}</td>
                    <td className="py-1">
                      {m.criancaId ? (
                        <Link href={`/painel/cadastros/${m.criancaId}`} className="text-marca-700 underline">
                          Sim, ver ficha
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-gray-600">Nenhuma pessoa informada.</p>
        )}
        <Dados>
          <Item rotulo="Rede de apoio">{lista(pessoa.redeApoio, ROTULO_REDE_APOIO, pessoa.redeApoioOutros)}</Item>
          <Item rotulo="Grupos de que participa">{lista(pessoa.gruposParticipa, ROTULO_GRUPO, pessoa.gruposOutros)}</Item>
        </Dados>
      </Secao>

      <Secao titulo="Situação socioeconômica" editar={editar(3, "Editar situação socioeconômica")}>
        <Dados>
          <Item rotulo="CRAS de referência">{pessoa.crasReferencia}</Item>
          <Item rotulo="Recebe benefício">{simNao(pessoa.recebeBeneficio)}</Item>
          <Item rotulo="Benefícios">{lista(pessoa.beneficios, ROTULO_BENEFICIO, pessoa.beneficiosOutros)}</Item>
          <Item rotulo="Renda familiar total">{moeda(pessoa.rendaFamiliarTotal)}</Item>
          <Item rotulo="Moradia">
            {pessoa.moradia &&
              (pessoa.moradia === "OUTRO" && pessoa.moradiaOutro
                ? `Outro: ${pessoa.moradiaOutro}`
                : ROTULO_MORADIA[pessoa.moradia])}
          </Item>
          <Item rotulo="A moradia tem">{lista(pessoa.instalacoes, ROTULO_INSTALACAO)}</Item>
          <Item rotulo="Meio de transporte">{lista(pessoa.meioTransporte, ROTULO_TRANSPORTE)}</Item>
          <Item rotulo="Despesas mensais da família">{moeda(pessoa.despesasMensais)}</Item>
        </Dados>
      </Secao>

      <Secao titulo="Documentos" editar={editar(4, "Editar documentos")}>
        <Dados>
          {Object.entries(DOCUMENTOS).map(([campo, rotulo]) => {
            const v = (pessoa as unknown as Record<string, string | null>)[campo];
            return (
              <Item key={campo} rotulo={rotulo}>
                {v && ROTULO_SIM_NAO[v]}
              </Item>
            );
          })}
        </Dados>
      </Secao>

      <Secao titulo="Saúde e lazer" editar={editar(5, "Editar saúde e lazer")}>
        <Dados>
          <Item rotulo="UBS de referência">{pessoa.ubsReferencia}</Item>
          <Item rotulo="Lazer">{pessoa.lazer}</Item>
          {mostraSensiveis ? (
            <>
              <Item rotulo="Problema de saúde">
                {[simNao(pessoa.problemaSaude), pessoa.problemaSaudeQual].filter(Boolean).join(" · ")}
              </Item>
              <Item rotulo="Deficiência">
                {[simNao(pessoa.deficiencia), pessoa.deficienciaQual].filter(Boolean).join(" · ")}
              </Item>
            </>
          ) : (
            <Item rotulo="Dados de saúde" largo>
              Não registrados (sem consentimento para dados sensíveis).
            </Item>
          )}
        </Dados>
      </Secao>

      <Secao titulo="Consentimentos">
        <ul className="flex flex-col gap-2">
          {pessoa.consentimentos.map((c) => (
            <li key={c.id} className="rounded-lg border border-gray-200 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{ROTULO_TIPO_CONSENTIMENTO[c.tipo]}</span>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    c.aceito && !c.revogadoEm ? "bg-sucesso-100 text-sucesso-900" : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {c.revogadoEm ? "Revogado" : c.aceito ? "Aceito" : "Não aceito"}
                </span>
              </div>
              <p className="text-gray-600">
                Termo versão {c.versaoTermo} · {formatarDataHora(c.aceitoEm)} · por {c.nomeResponsavel}
                {c.revogadoEm ? ` · revogado em ${formatarDataHora(c.revogadoEm)}` : ""}
              </p>
            </li>
          ))}
        </ul>
        {!anonimizada && verObservacoes && mostraSensiveis && (
          <FormAcao
            acao={revogarDadosSensiveis}
            rotulo="Revogar consentimento de dados sensíveis"
            tipo="perigo"
            confirmar="Revogar o consentimento e APAGAR etnia, identidade de gênero, saúde e deficiência desta ficha? A condição de saúde ou alergia das crianças é mantida, por segurança delas. Isso não pode ser desfeito; o aceite anterior fica no histórico."
          >
            <input type="hidden" name="pessoaId" value={pessoa.id} />
          </FormAcao>
        )}
        {!anonimizada && verObservacoes && !mostraSensiveis && (
          <details>
            <summary className="cursor-pointer text-sm font-medium text-marca-700 underline">
              Registrar novo consentimento de dados sensíveis
            </summary>
            <div className="mt-3">
              <FormConcederSensiveis pessoaId={pessoa.id} acao={concederDadosSensiveis} />
            </div>
          </details>
        )}
        {imagemVigente && (
          <FormAcao
            acao={revogarUsoImagem}
            rotulo="Revogar autorização de uso de imagem"
            tipo="perigo"
            confirmar="Revogar a autorização de uso de imagem desta pessoa? Vale também para as crianças participantes da família. O aceite anterior fica registrado."
          >
            <input type="hidden" name="pessoaId" value={pessoa.id} />
          </FormAcao>
        )}
      </Secao>

        </>
      )}

      {verObservacoes && !anonimizada && (
        <Secao titulo="Vulnerabilidades sociofamiliares (preenchimento técnico)">
          <p className="text-sm text-gray-600">
            Visível apenas para a equipe logada (colaboradores e administradores). Cada registro guarda o autor e a data, e cada leitura fica registrada.
          </p>
          <FormAcao acao={criarObservacao} rotulo="Adicionar observação" tipo="primario" className="flex-col items-stretch">
            <input type="hidden" name="pessoaId" value={pessoa.id} />
            <label className="flex flex-col gap-1 text-sm font-medium">
              Nova observação
              <textarea
                name="texto"
                rows={4}
                maxLength={MAX_OBSERVACAO}
                required
                className="campo font-normal"
                placeholder="Descreva as vulnerabilidades observadas."
              />
            </label>
          </FormAcao>
          {observacoes.length === 0 ? (
            <p className="text-sm text-gray-600">Nenhuma observação registrada.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {observacoes.map((o) => (
                <li key={o.id} className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">
                    {o.autor.nome} · {formatarDataHora(o.criadoEm)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{o.texto}</p>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}

      {usuario.papel === "ADMIN" && (
        <Secao titulo="Excluir cadastro">
          <p className="text-sm text-gray-600">
            Atende ao pedido de eliminação dos dados feito pela pessoa titular (LGPD, art. 18, VI). Só o
            administrador vê esta seção, e a ação fica registrada na auditoria apenas com o identificador do
            cadastro.
          </p>
          <details>
            <summary className="cursor-pointer text-sm font-medium text-red-700 underline">
              Anonimizar ou excluir este cadastro
            </summary>
            <div className="mt-4">
              <FormExcluir
                pessoaId={pessoa.id}
                nomeCompleto={pessoa.nomeCompleto}
                jaAnonimizada={anonimizada}
                criancas={pessoa.criancas.filter((c) => !c.anonimizadaEm).map((c) => c.nomeCompleto)}
              />
            </div>
          </details>
        </Secao>
      )}
    </div>
  );
}

/**
 * Registra VER_OBSERVACOES uma vez por abertura da ficha. A página também é renderizada de novo depois de
 * cada ação (inscrever, revogar etc.), então a mesma pessoa/ficha só gera novo registro após 10 minutos.
 */
async function registrarAberturaDeObservacoes(usuarioId: string, pessoaId: string) {
  const recente = await prisma.logAuditoria.findFirst({
    where: {
      usuarioId,
      acao: "VER_OBSERVACOES",
      entidade: "Pessoa",
      entidadeId: pessoaId,
      criadoEm: { gte: new Date(Date.now() - 10 * 60 * 1000) },
    },
    select: { id: true },
  });
  if (!recente) await registrarLog(usuarioId, "VER_OBSERVACOES", "Pessoa", pessoaId);
}

/** Só informa, nunca bloqueia: o que conferir antes de inscrever. */
function AvisosAntesDeInscrever({
  duplicados,
  cpfConflito = false,
}: {
  duplicados: PossivelDuplicado[];
  cpfConflito?: boolean;
}) {
  return (
    <>
      {duplicados.length > 0 && (
        <div role="alert" className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-semibold">Possível cadastro duplicado</p>
          <p>Já existe outra pessoa com o mesmo nome e a mesma data de nascimento. Confira antes de inscrever:</p>
          <ul className="mt-1 list-disc pl-5">
            {duplicados.map((d) => (
              <li key={d.id}>
                <Link href={`/painel/cadastros/${d.id}`} className="underline">
                  {d.nomeCompleto}
                </Link>{" "}
                (cadastrada em {formatarData(d.criadoEm)})
              </li>
            ))}
          </ul>
        </div>
      )}
      {cpfConflito && (
        <p role="alert" className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          O CPF informado no link já pertence a outro cadastro e não foi gravado nesta ficha. Confira se é a mesma
          pessoa antes de inscrever.
        </p>
      )}
    </>
  );
}

/** `editar`: link para a edição da ficha direto na etapa correspondente. */
function Secao({
  titulo,
  editar,
  children,
}: {
  titulo: string;
  editar?: { href: string; rotulo: string };
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{titulo}</h2>
        {editar && (
          <Link href={editar.href} className="text-sm text-marca-700 underline">
            {editar.rotulo}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Dados({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{children}</dl>;
}

function Item({ rotulo, children, largo }: { rotulo: string; children?: React.ReactNode; largo?: boolean }) {
  const vazio = children === null || children === undefined || children === false || children === "";
  return (
    <div className={largo ? "sm:col-span-2" : undefined}>
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{rotulo}</dt>
      <dd className="text-sm">{vazio ? "—" : children}</dd>
    </div>
  );
}
