import { registrarLog } from "@/lib/auditoria";
import { montarCsv } from "@/lib/csv";
import { exigirUsuario } from "@/lib/dal";
import { formatarData, formatarDataHora, formatarDataUtc } from "@/lib/formatar";
import { montarZip } from "@/lib/zip";
import { prisma } from "@/lib/prisma";
import { rotulosMotivoProcura } from "@/lib/programa-scfv";
import {
  DOCUMENTOS,
  ROTULO_BENEFICIO,
  ROTULO_ESCOLARIDADE,
  ROTULO_ESTADO_CIVIL,
  ROTULO_ETNIA,
  ROTULO_ORIGEM,
  ROTULO_STATUS_TRIAGEM,
  ROTULO_TIPO_CONSENTIMENTO,
  ROTULO_GRUPO,
  ROTULO_IDENTIDADE_GENERO,
  ROTULO_INSTALACAO,
  ROTULO_MORADIA,
  ROTULO_PERIODO_ESCOLAR,
  ROTULO_REDE_APOIO,
  ROTULO_SIM_NAO,
  ROTULO_STATUS_INSCRICAO,
  ROTULO_TRANSPORTE,
  ROTULO_TURNO,
} from "@/lib/rotulos";

// Exportação completa, só para ADMIN, por POST (formulário na lista de cadastros): um link externo não a dispara.
// Dados sensíveis sem consentimento já são null no banco e continuam vazios aqui.
// Cadastros anonimizados ficam fora de cadastros, familia, consentimentos e observacoes (não há mais dados
// pessoais a exportar), mas continuam em inscricoes.csv, como "Cadastro anonimizado", para as estatísticas.
// As observações técnicas ficam em arquivo próprio, com log próprio, e também entram no backup (ZIP).
// Crianças participantes (#44) aparecem em cadastros.csv como linhas próprias, com o responsável.
// O motivo da procura das crianças (dado muito sensível) NÃO entra em nenhum CSV avulso: só no backup
// (ZIP, para não perder dados), em arquivo próprio e com log próprio.
// O mesmo vale para a condição de saúde ou alergia das crianças (#49) e para os dados sensíveis do responsável
// (saúde, deficiência, etnia e identidade de gênero).

const simNao = (v: boolean | null) => (v === null ? "" : v ? "Sim" : "Não");
const rot = (m: Record<string, string>, v: string | null) => (v ? (m[v] ?? v) : "");
const lista = (vs: string[], m: Record<string, string>) => vs.map((v) => m[v] ?? v).join("; ");
const dinheiro = (v: { toNumber: () => number } | null) => (v === null ? "" : v.toNumber().toFixed(2).replace(".", ","));
const dataUtc = (d: Date | null) => (d ? formatarDataUtc(d) : "");
const data = (d: Date | null) => (d ? formatarData(d) : "");
const dataHora = (d: Date | null) => (d ? formatarDataHora(d) : "");

const GERADORES = {
  cadastros: csvCadastros,
  inscricoes: csvInscricoes,
  triagens: csvTriagens,
  consentimentos: csvConsentimentos,
  familia: csvFamilia,
  observacoes: csvObservacoes,
  programas: csvProgramas,
} as const;
type Arquivo = keyof typeof GERADORES;

/** Arquivos que só existem dentro do backup (ZIP). */
const SO_NO_BACKUP = {
  "motivos-procura": csvMotivosProcura,
  "saude-criancas": csvSaudeCriancas,
  "dados-sensiveis": csvDadosSensiveis,
} as const;

export async function POST(request: Request) {
  const usuario = await exigirUsuario(["ADMIN"]);

  // Defesa extra: se o navegador informou a origem, ela precisa ser este mesmo site.
  const origem = request.headers.get("origin");
  if (origem && origem !== new URL(request.url).origin) return new Response("Origem inválida.", { status: 403 });

  const arquivo = String((await request.formData()).get("arquivo") ?? "");

  if (arquivo === "backup") {
    const geradores = { ...GERADORES, ...SO_NO_BACKUP };
    const nomes = Object.keys(geradores) as (keyof typeof geradores)[];
    const conteudos = await Promise.all(nomes.map((n) => geradores[n]()));
    const zip = montarZip(nomes.map((n, i) => ({ nome: `${n}.csv`, conteudo: conteudos[i] })));
    await registrarLog(usuario.id, "EXPORTAR", "backup");
    await registrarLog(usuario.id, "EXPORTAR", "observacoes");
    await registrarLog(usuario.id, "EXPORTAR", "motivos-procura");
    await registrarLog(usuario.id, "EXPORTAR", "saude-criancas");
    await registrarLog(usuario.id, "EXPORTAR", "dados-sensiveis");
    const dia = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    return new Response(zip as BodyInit, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="backup-janela-${dia}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (!Object.hasOwn(GERADORES, arquivo)) return new Response("Arquivo inválido.", { status: 400 });
  const csv = await GERADORES[arquivo as Arquivo]();
  await registrarLog(usuario.id, "EXPORTAR", arquivo);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${arquivo}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

async function csvCadastros() {
  const pessoas = await prisma.pessoa.findMany({
    where: { anonimizadaEm: null },
    orderBy: { criadoEm: "asc" },
    // Motivo da procura e dados sensíveis (das crianças e do responsável) nem são lidos aqui (não entram no CSV geral).
    omit: {
      motivoProcura: true,
      motivoProcuraOutro: true,
      condicaoSaude: true,
      condicaoSaudeQual: true,
      identidadeGenero: true,
      etnia: true,
      problemaSaude: true,
      problemaSaudeQual: true,
      deficiencia: true,
      deficienciaQual: true,
    },
    include: {
      membrosFamilia: { orderBy: { nome: "asc" } },
      consentimentos: { orderBy: { aceitoEm: "desc" } },
      responsavel: { select: { nomeCompleto: true, consentimentos: { orderBy: { aceitoEm: "desc" } } } },
    },
  });

  // Criança: os termos são os do responsável.
  const consent = (p: (typeof pessoas)[number], tipo: string) => {
    const c = (p.responsavel?.consentimentos ?? p.consentimentos).find((x) => x.tipo === tipo);
    return c ? (c.revogadoEm ? "Revogado" : c.aceito ? "Aceito" : "Não aceito") : "";
  };

  const cabecalho = [
    "ID", "Tipo", "ID do responsável", "Responsável",
    "Nome completo", "Nome social", "CPF", "NIS", "RG", "Data de nascimento", "Cidade onde nasceu",
    "Telefone principal", "É WhatsApp", "Telefone secundário", "E-mail",
    "CEP", "Logradouro", "Número", "Complemento", "Bairro", "Cidade", "UF",
    "Escolaridade", "Estado civil", "Trabalha", "Ocupação",
    "Escola", "Série", "Turno/horário da escola", "Turno desejado na ONG",
    "Composição familiar", "Rede de apoio", "Rede de apoio (outros)",
    "CRAS de referência", "Recebe benefício", "Benefícios", "Benefícios (outros)", "Renda familiar total (R$)",
    "Moradia", "Moradia (outro)", "A moradia tem", "Meio de transporte", "Despesas mensais (R$)",
    ...Object.values(DOCUMENTOS),
    "Lazer", "Grupos de que participa", "Grupos (outros)",
    "UBS de referência",
    "Termo de condicionalidades", "Dados sensíveis", "Uso de imagem",
    "Origem do cadastro", "Cadastrado em",
  ];

  const linhas = pessoas.map((p) => [
    p.id, p.responsavelId ? "Criança participante" : "Responsável", p.responsavelId, p.responsavel?.nomeCompleto,
    p.nomeCompleto, p.nomeSocial, p.cpf, p.nis, p.rg, dataUtc(p.dataNascimento), p.cidadeNascimento,
    p.telefonePrincipal, simNao(p.principalWhatsapp), p.telefoneSecundario, p.email,
    p.cep, p.logradouro, p.numero, p.complemento, p.bairro, p.cidade, p.uf,
    rot(ROTULO_ESCOLARIDADE, p.escolaridade), rot(ROTULO_ESTADO_CIVIL, p.estadoCivil),
    simNao(p.trabalha), p.ocupacao,
    p.escola, p.serie, rot(ROTULO_PERIODO_ESCOLAR, p.periodoEscolar), rot(ROTULO_TURNO, p.turnoDesejado),
    p.membrosFamilia
      .map((m) => {
        const extras = [m.parentesco, m.dataNascimento ? `nasc. ${dataUtc(m.dataNascimento)}` : "", m.criancaId ? "participa" : ""];
        return `${m.nome} (${extras.filter(Boolean).join(", ")})`;
      })
      .join("; "),
    lista(p.redeApoio, ROTULO_REDE_APOIO), p.redeApoioOutros,
    p.crasReferencia, simNao(p.recebeBeneficio), lista(p.beneficios, ROTULO_BENEFICIO), p.beneficiosOutros,
    dinheiro(p.rendaFamiliarTotal),
    rot(ROTULO_MORADIA, p.moradia), p.moradiaOutro, lista(p.instalacoes, ROTULO_INSTALACAO),
    lista(p.meioTransporte, ROTULO_TRANSPORTE), dinheiro(p.despesasMensais),
    ...Object.keys(DOCUMENTOS).map((c) => rot(ROTULO_SIM_NAO, (p as unknown as Record<string, string | null>)[c])),
    p.lazer, lista(p.gruposParticipa, ROTULO_GRUPO), p.gruposOutros,
    p.ubsReferencia,
    consent(p, "CONDICIONALIDADES"), consent(p, "DADOS_SENSIVEIS"), consent(p, "USO_IMAGEM"),
    p.origemCadastro === "CONVITE" ? "Link de convite" : "Equipe (painel)", data(p.criadoEm),
  ]);

  return montarCsv(cabecalho, linhas);
}

async function csvInscricoes() {
  const inscricoes = await prisma.inscricao.findMany({
    orderBy: [{ ano: "desc" }, { criadoEm: "asc" }],
    include: {
      pessoa: {
        select: { nomeCompleto: true, nomeSocial: true, cpf: true, responsavelId: true, responsavel: { select: { nomeCompleto: true } } },
      },
      aprovadoPor: { select: { nome: true } },
      programa: { select: { nome: true } },
    },
  });
  return montarCsv(
    ["ID da pessoa", "Pessoa", "Nome social", "CPF", "ID do responsável", "Responsável", "Programa", "Ano", "Turno", "Status", "Ativada por", "Ativada em", "Lançada na Gerando Falcões em"],
    inscricoes.map((i) => [
      i.pessoaId, i.pessoa.nomeCompleto, i.pessoa.nomeSocial, i.pessoa.cpf, i.pessoa.responsavelId, i.pessoa.responsavel?.nomeCompleto,
      i.programa.nome, i.ano, i.turno ? ROTULO_TURNO[i.turno] : "", ROTULO_STATUS_INSCRICAO[i.status],
      i.aprovadoPor?.nome, data(i.aprovadoEm), data(i.cadastradaGerandoFalcoesEm),
    ]),
  );
}

async function csvTriagens() {
  // Sem programa (#46): a triagem não define programa. "Cadastro (ID)" é a ficha gerada, se houver.
  const triagens = await prisma.triagem.findMany({
    orderBy: { criadoEm: "asc" },
    include: { avaliadoPor: { select: { nome: true } } },
  });
  return montarCsv(
    [
      "ID", "Nome", "Telefone", "CEP", "Cidade", "Bairro", "Como conheceu", "Pelo site", "O que procura", "Status",
      "Observação", "Avaliado por", "Avaliado em", "Cadastro (ID)", "Registrada em",
    ],
    triagens.map((t) => [
      t.id, t.nome, t.telefone, t.cep, t.cidade, t.bairro, ROTULO_ORIGEM[t.origem], simNao(t.enviadaPeloSite), t.motivo,
      ROTULO_STATUS_TRIAGEM[t.status], t.observacao, t.avaliadoPor?.nome, dataHora(t.avaliadoEm), t.pessoaId,
      dataHora(t.criadoEm),
    ]),
  );
}

async function csvConsentimentos() {
  const consentimentos = await prisma.consentimento.findMany({
    where: { pessoa: { anonimizadaEm: null } },
    orderBy: [{ pessoaId: "asc" }, { aceitoEm: "asc" }],
    include: { pessoa: { select: { nomeCompleto: true } } },
  });
  return montarCsv(
    ["ID da pessoa", "Pessoa", "Tipo", "Aceito", "Versão do termo", "Aceito em", "Quem aceitou", "Revogado em"],
    consentimentos.map((c) => [
      c.pessoaId, c.pessoa.nomeCompleto, ROTULO_TIPO_CONSENTIMENTO[c.tipo], simNao(c.aceito), c.versaoTermo,
      dataHora(c.aceitoEm), c.nomeResponsavel, dataHora(c.revogadoEm),
    ]),
  );
}

async function csvFamilia() {
  const membros = await prisma.membroFamiliar.findMany({
    where: { pessoa: { anonimizadaEm: null } },
    orderBy: [{ pessoaId: "asc" }, { nome: "asc" }],
    include: { pessoa: { select: { nomeCompleto: true } } },
  });
  return montarCsv(
    ["ID da pessoa", "Pessoa", "Nome do familiar", "Parentesco", "Data de nascimento", "Trabalha", "Criança participante", "ID da criança"],
    membros.map((m) => [
      m.pessoaId, m.pessoa.nomeCompleto, m.nome, m.parentesco, dataUtc(m.dataNascimento), simNao(m.trabalha),
      m.criancaId ? "Sim" : "Não", m.criancaId,
    ]),
  );
}

/** Só no backup (ZIP): motivo da procura das crianças participantes, dado muito sensível. */
async function csvMotivosProcura() {
  const criancas = await prisma.pessoa.findMany({
    where: { anonimizadaEm: null, responsavelId: { not: null } },
    orderBy: { criadoEm: "asc" },
    select: { id: true, nomeCompleto: true, motivoProcura: true, motivoProcuraOutro: true },
  });
  return montarCsv(
    ["ID da criança", "Criança", "Motivo da procura"],
    criancas.map((c) => [c.id, c.nomeCompleto, rotulosMotivoProcura(c.motivoProcura, c.motivoProcuraOutro).join("; ")]),
  );
}

/** Só no backup (ZIP): condição de saúde ou alergia das crianças participantes, dado sensível. */
async function csvSaudeCriancas() {
  const criancas = await prisma.pessoa.findMany({
    where: { anonimizadaEm: null, responsavelId: { not: null }, condicaoSaude: { not: null } },
    orderBy: { criadoEm: "asc" },
    select: { id: true, nomeCompleto: true, condicaoSaude: true, condicaoSaudeQual: true },
  });
  return montarCsv(
    ["ID da criança", "Criança", "Tem condição de saúde ou alergia", "Qual"],
    criancas.map((c) => [c.id, c.nomeCompleto, simNao(c.condicaoSaude), c.condicaoSaudeQual]),
  );
}

/** Só no backup (ZIP): saúde, deficiência, etnia e identidade de gênero do responsável (com consentimento). */
async function csvDadosSensiveis() {
  const pessoas = await prisma.pessoa.findMany({
    where: { anonimizadaEm: null, responsavelId: null },
    orderBy: { criadoEm: "asc" },
    select: {
      id: true, nomeCompleto: true, identidadeGenero: true, etnia: true,
      problemaSaude: true, problemaSaudeQual: true, deficiencia: true, deficienciaQual: true,
    },
  });
  // Quem não respondeu ou não consentiu não tem nada gravado: fica fora do arquivo.
  const comDados = pessoas.filter(
    (p) => p.identidadeGenero !== null || p.etnia !== null || p.problemaSaude !== null || p.deficiencia !== null,
  );
  return montarCsv(
    ["ID", "Responsável", "Identidade de gênero", "Etnia", "Problema de saúde", "Qual problema de saúde", "Deficiência", "Qual deficiência"],
    comDados.map((p) => [
      p.id, p.nomeCompleto, rot(ROTULO_IDENTIDADE_GENERO, p.identidadeGenero), rot(ROTULO_ETNIA, p.etnia),
      simNao(p.problemaSaude), p.problemaSaudeQual, simNao(p.deficiencia), p.deficienciaQual,
    ]),
  );
}

async function csvObservacoes() {
  const observacoes = await prisma.observacaoTecnica.findMany({
    where: { pessoa: { anonimizadaEm: null } },
    orderBy: [{ pessoaId: "asc" }, { criadoEm: "asc" }],
    include: { pessoa: { select: { nomeCompleto: true } }, autor: { select: { nome: true } } },
  });
  return montarCsv(
    ["ID da pessoa", "Pessoa", "Observação", "Autor", "Registrada em"],
    observacoes.map((o) => [o.pessoaId, o.pessoa.nomeCompleto, o.texto, o.autor.nome, dataHora(o.criadoEm)]),
  );
}

/** Programas cadastrados pelo Admin (o backup fica completo: as inscrições citam o programa pelo nome). */
async function csvProgramas() {
  const programas = await prisma.programa.findMany({
    orderBy: [{ ordem: { sort: "asc", nulls: "last" } }, { nome: "asc" }],
  });
  return montarCsv(
    ["ID", "Nome", "Situação", "Criado em"],
    programas.map((p) => [p.id, p.nome, p.ativo ? "Ativo" : "Desativado", data(p.criadoEm)]),
  );
}
