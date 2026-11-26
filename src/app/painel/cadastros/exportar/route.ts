import { registrarLog } from "@/lib/auditoria";
import { montarCsv } from "@/lib/csv";
import { exigirUsuario } from "@/lib/dal";
import { formatarData, formatarDataUtc } from "@/lib/formatar";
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
  ROTULO_PROGRAMA,
  ROTULO_REDE_APOIO,
  ROTULO_SIM_NAO,
  ROTULO_STATUS_INSCRICAO,
  ROTULO_TRANSPORTE,
  ROTULO_TURNO,
  ROTULO_VINCULOS,
} from "@/lib/rotulos";

// Exportação completa, só para ADMIN. As observações técnicas NÃO fazem parte dela.
// Dados sensíveis sem consentimento já são null no banco e continuam vazios aqui.
// Cadastros anonimizados ficam fora de cadastros.csv (não há mais dados pessoais a exportar), mas
// continuam em inscricoes.csv, identificados como "Cadastro anonimizado", para as estatísticas.

const simNao = (v: boolean | null) => (v === null ? "" : v ? "Sim" : "Não");
const rot = (m: Record<string, string>, v: string | null) => (v ? (m[v] ?? v) : "");
const lista = (vs: string[], m: Record<string, string>) => vs.map((v) => m[v] ?? v).join("; ");
const dinheiro = (v: { toNumber: () => number } | null) => (v === null ? "" : v.toNumber().toFixed(2).replace(".", ","));
const dataUtc = (d: Date | null) => (d ? formatarDataUtc(d) : "");
const data = (d: Date | null) => (d ? formatarData(d) : "");

export async function GET(request: Request) {
  const usuario = await exigirUsuario(["ADMIN"]);
  const arquivo = new URL(request.url).searchParams.get("arquivo");
  if (arquivo !== "cadastros" && arquivo !== "inscricoes") {
    return new Response("Arquivo inválido.", { status: 400 });
  }

  const csv = arquivo === "cadastros" ? await csvCadastros() : await csvInscricoes();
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
    include: {
      membrosFamilia: { orderBy: { nome: "asc" } },
      consentimentos: { orderBy: { aceitoEm: "desc" } },
    },
  });

  const consent = (p: (typeof pessoas)[number], tipo: string) => {
    const c = p.consentimentos.find((x) => x.tipo === tipo);
    return c ? (c.revogadoEm ? "Revogado" : c.aceito ? "Aceito" : "Não aceito") : "";
  };

  const cabecalho = [
    "ID", "Nome completo", "Nome social", "CPF", "RG", "Data de nascimento", "Cidade onde nasceu",
    "Telefone principal", "É WhatsApp", "Telefone secundário", "E-mail",
    "CEP", "Logradouro", "Número", "Complemento", "Bairro", "Cidade", "UF",
    "Escolaridade", "Estado civil", "Identidade de gênero", "Etnia", "Trabalha", "Ocupação", "Escola", "Série",
    "Composição familiar", "Vínculos familiares", "Rede de apoio", "Rede de apoio (outros)",
    "CRAS de referência", "Recebe benefício", "Benefícios", "Benefícios (outros)", "Renda familiar total (R$)",
    "Moradia", "Moradia (outro)", "A moradia tem", "Meio de transporte", "Gasto com transporte (R$)", "Despesas mensais (R$)",
    ...Object.values(DOCUMENTOS),
    "Lazer", "Grupos de que participa", "Grupos (outros)",
    "Problema de saúde", "Qual problema de saúde", "Deficiência", "Qual deficiência", "UBS de referência",
    "Termo de condicionalidades", "Dados sensíveis", "Uso de imagem",
    "Origem do cadastro", "Cadastrado em",
  ];

  const linhas = pessoas.map((p) => [
    p.id, p.nomeCompleto, p.nomeSocial, p.cpf, p.rg, dataUtc(p.dataNascimento), p.cidadeNascimento,
    p.telefonePrincipal, simNao(p.principalWhatsapp), p.telefoneSecundario, p.email,
    p.cep, p.logradouro, p.numero, p.complemento, p.bairro, p.cidade, p.uf,
    rot(ROTULO_ESCOLARIDADE, p.escolaridade), rot(ROTULO_ESTADO_CIVIL, p.estadoCivil),
    rot(ROTULO_IDENTIDADE_GENERO, p.identidadeGenero), rot(ROTULO_ETNIA, p.etnia),
    simNao(p.trabalha), p.ocupacao, p.escola, p.serie,
    p.membrosFamilia
      .map((m) => {
        const extras = [m.parentesco, m.dataNascimento ? `nasc. ${dataUtc(m.dataNascimento)}` : "", m.renda ? `renda R$ ${dinheiro(m.renda)}` : ""];
        return `${m.nome} (${extras.filter(Boolean).join(", ")})`;
      })
      .join("; "),
    rot(ROTULO_VINCULOS, p.vinculosFamiliares), lista(p.redeApoio, ROTULO_REDE_APOIO), p.redeApoioOutros,
    p.crasReferencia, simNao(p.recebeBeneficio), lista(p.beneficios, ROTULO_BENEFICIO), p.beneficiosOutros,
    dinheiro(p.rendaFamiliarTotal),
    rot(ROTULO_MORADIA, p.moradia), p.moradiaOutro, lista(p.instalacoes, ROTULO_INSTALACAO),
    lista(p.meioTransporte, ROTULO_TRANSPORTE), dinheiro(p.gastoTransporte), dinheiro(p.despesasMensais),
    ...Object.keys(DOCUMENTOS).map((c) => rot(ROTULO_SIM_NAO, (p as unknown as Record<string, string | null>)[c])),
    p.lazer, lista(p.gruposParticipa, ROTULO_GRUPO), p.gruposOutros,
    simNao(p.problemaSaude), p.problemaSaudeQual, simNao(p.deficiencia), p.deficienciaQual, p.ubsReferencia,
    consent(p, "CONDICIONALIDADES"), consent(p, "DADOS_SENSIVEIS"), consent(p, "USO_IMAGEM"),
    p.origemCadastro === "CONVITE" ? "Link de convite" : "Equipe (painel)", data(p.criadoEm),
  ]);

  return montarCsv(cabecalho, linhas);
}

async function csvInscricoes() {
  const inscricoes = await prisma.inscricao.findMany({
    orderBy: [{ ano: "desc" }, { criadoEm: "asc" }],
    include: {
      pessoa: { select: { nomeCompleto: true, nomeSocial: true, cpf: true } },
      aprovadoPor: { select: { nome: true } },
    },
  });
  return montarCsv(
    ["ID da pessoa", "Pessoa", "Nome social", "CPF", "Programa", "Ano", "Turno", "Status", "Aprovado por", "Aprovado em", "Lançada na Gerando Falcões em"],
    inscricoes.map((i) => [
      i.pessoaId, i.pessoa.nomeCompleto, i.pessoa.nomeSocial, i.pessoa.cpf,
      ROTULO_PROGRAMA[i.programa], i.ano, i.turno ? ROTULO_TURNO[i.turno] : "", ROTULO_STATUS_INSCRICAO[i.status],
      i.aprovadoPor?.nome, data(i.aprovadoEm), data(i.cadastradaGerandoFalcoesEm),
    ]),
  );
}
