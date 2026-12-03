// Popula o banco de DEMONSTRAÇÃO com dados 100% fictícios (nomes "Exemplo", CPFs gerados, telefones
// (11) 90000-XXXX, e-mails @exemplo.org). Uso: npm run db:seed:demo (lê .env.demo.local).
//
// Proteções: só roda com CONFIRMO_BANCO_DEMO=sim e se o host do banco não for o de produção
// (HOST_PRODUCAO); recusa banco que já tenha cadastros, a menos que DEMO_REPOPULAR=sim (apaga os dados
// do banco de demo e cria de novo). Para os usuários que vieram da produção (a branch do Neon herda o
// admin real), veja DEMO_REMOVER_USUARIOS_REAIS no README.
import { PrismaPg } from "@prisma/adapter-pg";
import { verificarBancoDemo } from "./guarda-demo.mjs";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import type { StatusInscricao, StatusTriagem, Turno } from "../src/generated/prisma/enums";
import { gerarHashSenha } from "../src/lib/senha";
import { gerarToken, hashToken } from "../src/lib/token";
import { VERSAO_TERMOS } from "../src/lib/termos";

verificarBancoDemo();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const ANO = new Date().getFullYear();
const DIA = 24 * 60 * 60 * 1000;
const agora = Date.now();
const haDias = (n: number, hora = 14) => new Date(agora - n * DIA - (14 - hora) * 3600 * 1000);
const emDias = (n: number) => new Date(agora + n * DIA);

/** Data de nascimento (coluna date) de quem tem `anos` anos e `meses` meses completos hoje. */
function nasc(anos: number, meses = 0) {
  const h = new Date(agora);
  return new Date(Date.UTC(h.getUTCFullYear() - anos, h.getUTCMonth() - meses, Math.min(h.getUTCDate(), 28)));
}
const data = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** CPF válido gerado a partir de um número (todos fictícios e sem dígitos repetidos). */
function cpf(n: number) {
  const base = String(100000000 + ((n * 7919 + 12345) % 899999999)).padStart(9, "0").split("").map(Number);
  const dv = (d: number[]) => {
    const soma = d.reduce((s, x, i) => s + x * (d.length + 1 - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const d1 = dv(base);
  const d2 = dv([...base, d1]);
  const t = [...base, d1, d2].join("");
  return `${t.slice(0, 3)}.${t.slice(3, 6)}.${t.slice(6, 9)}-${t.slice(9)}`;
}
const fone = (n: number) => `(11) 90000-${String(n).padStart(4, "0")}`;
const cyc = <T>(a: T[], i: number) => a[i % a.length];

const BAIRROS = ["Jardim Esperança", "Vila Nova Aurora", "Parque das Flores", "Recanto Verde", "Jardim Primavera"];
const CRAS = ["CRAS Exemplo Jardim Esperança", "CRAS Exemplo Vila Nova", "CRAS Exemplo Parque das Flores"];
const UBS = ["UBS Exemplo Jardim Esperança", "UBS Exemplo Recanto Verde", "UBS Exemplo Vila Nova"];
const RUAS = ["Rua das Acácias", "Rua Exemplo", "Avenida dos Ipês", "Rua Santa Clara", "Travessa da Paz"];

// Programas da demonstração: os mesmos 5 que a migração cria (20261203100000_programas_tabela).
// SCFV e Decolagem são achados pelo `codigo`; os demais, pelo nome.
const PROGRAMAS = {
  SCFV: { nome: "SCFV", codigo: "SCFV", ativo: true, ordem: 1 },
  DECOLAGEM: { nome: "Decolagem", codigo: "DECOLAGEM", ativo: true, ordem: 2 },
  FAMILIAS: { nome: "Famílias", codigo: null, ativo: true, ordem: 3 },
  LEITE: { nome: "Programa do Leite", codigo: null, ativo: true, ordem: 4 },
  MAIS_50: { nome: "50+", codigo: null, ativo: false, ordem: 5 },
} as const;
type ChavePrograma = keyof typeof PROGRAMAS;

type Consent = "sim" | "nao";
type Spec = {
  nome: string;
  programa: ChavePrograma;
  nascimento: Date;
  status: StatusInscricao;
  turno?: Turno;
  responsavel?: string; // SCFV: quem aceita os termos (a ficha é da criança)
  sens?: Consent; // dados sensíveis
  imagem?: Consent; // uso de imagem
  gf?: number; // Decolagem: lançada na Gerando Falcões há N dias
  convite?: boolean; // veio pelo link do convite
  semCpf?: boolean;
  nomeSocial?: string;
  homem?: boolean; // adultos: identidade de gênero fictícia coerente com o nome
  criadaHa: number;
  aprovadaHa?: number;
};

const SCFV: Spec[] = [
  { nome: "Lucas Almeida Exemplo", programa: "SCFV", nascimento: nasc(8, 3), status: "ATIVA", turno: "MANHA", responsavel: "Fernanda Almeida Exemplo", convite: true, criadaHa: 38, aprovadaHa: 35 },
  { nome: "Helena Costa Exemplo", programa: "SCFV", nascimento: nasc(7, 1), status: "ATIVA", turno: "MANHA", responsavel: "Juliana Costa Exemplo", convite: true, criadaHa: 36, aprovadaHa: 33 },
  { nome: "Miguel Ferreira Exemplo", programa: "SCFV", nascimento: nasc(10, 5), status: "ATIVA", turno: "MANHA", responsavel: "Rosana Ferreira Exemplo", criadaHa: 34, aprovadaHa: 31 },
  { nome: "Alice Ribeiro Exemplo", programa: "SCFV", nascimento: nasc(6, 8), status: "ATIVA", turno: "MANHA", responsavel: "Adriana Ribeiro Exemplo", imagem: "nao", criadaHa: 33, aprovadaHa: 30 },
  { nome: "Davi Santos Exemplo", programa: "SCFV", nascimento: nasc(9, 2), status: "ATIVA", turno: "MANHA", responsavel: "Cristiane Santos Exemplo", criadaHa: 30, aprovadaHa: 27 },
  { nome: "Laura Martins Exemplo", programa: "SCFV", nascimento: nasc(11, 4), status: "ATIVA", turno: "MANHA", responsavel: "Simone Martins Exemplo", criadaHa: 28, aprovadaHa: 25 },
  { nome: "Pedro Carvalho Exemplo", programa: "SCFV", nascimento: nasc(8, 9), status: "ATIVA", turno: "TARDE", responsavel: "Eliane Carvalho Exemplo", imagem: "nao", criadaHa: 26, aprovadaHa: 22 },
  { nome: "Sofia Gomes Exemplo", programa: "SCFV", nascimento: nasc(7, 6), status: "ATIVA", turno: "TARDE", responsavel: "Patrícia Gomes Exemplo", criadaHa: 24, aprovadaHa: 20 },
  { nome: "Arthur Nascimento Exemplo", programa: "SCFV", nascimento: nasc(10, 1), status: "ATIVA", turno: "TARDE", responsavel: "Viviane Nascimento Exemplo", criadaHa: 21, aprovadaHa: 18 },
  { nome: "Valentina Barros Exemplo", programa: "SCFV", nascimento: nasc(6, 2), status: "PRE_INSCRITA", responsavel: "Daniele Barros Exemplo", sens: "nao", criadaHa: 4 },
];

const DECOLAGEM: Spec[] = [
  { nome: "Joana Pereira Exemplo", programa: "DECOLAGEM", nascimento: data("1985-04-12"), status: "ATIVA", gf: 20, criadaHa: 40, aprovadaHa: 36 },
  { nome: "Maria das Dores Silva Exemplo", programa: "DECOLAGEM", nascimento: data("1978-09-03"), status: "ATIVA", gf: 18, criadaHa: 39, aprovadaHa: 35 },
  { nome: "Aline Moreira Exemplo", programa: "DECOLAGEM", nascimento: data("1992-01-27"), status: "ATIVA", sens: "nao", criadaHa: 32, aprovadaHa: 29 },
  { nome: "Cláudia Teixeira Exemplo", programa: "DECOLAGEM", nascimento: data("1980-06-18"), status: "ATIVA", nomeSocial: "Cléo Teixeira", criadaHa: 29, aprovadaHa: 26 },
  { nome: "Sandra Oliveira Exemplo", programa: "DECOLAGEM", nascimento: data("1975-11-30"), status: "ATIVA", gf: 12, criadaHa: 25, aprovadaHa: 21 },
  { nome: "Renata Barbosa Exemplo", programa: "DECOLAGEM", nascimento: data("1996-03-08"), status: "PRE_INSCRITA", sens: "nao", convite: true, criadaHa: 3 },
  { nome: "Luciana Duarte Exemplo", programa: "DECOLAGEM", nascimento: data("1988-08-21"), status: "LISTA_ESPERA", convite: true, criadaHa: 15 },
  { nome: "Tânia Mendes Exemplo", programa: "DECOLAGEM", nascimento: data("1983-12-05"), status: "DESLIGADA", imagem: "nao", criadaHa: 45, aprovadaHa: 42 },
  // Mesmo nome e nascimento de Joana Pereira Exemplo, sem CPF: aparece o alerta de possível duplicidade.
  { nome: "Joana Pereira Exemplo", programa: "DECOLAGEM", nascimento: data("1985-04-12"), status: "PRE_INSCRITA", semCpf: true, criadaHa: 2 },
];

// Famílias: cadastro geral, para quem fica sem programa se outro encerrar.
const FAMILIAS: Spec[] = [
  { nome: "Rosa Maria Exemplo", programa: "FAMILIAS", nascimento: data("1979-02-10"), status: "ATIVA", criadaHa: 27, aprovadaHa: 24 },
  { homem: true, nome: "Josué Batista Exemplo", programa: "FAMILIAS", nascimento: data("1986-07-22"), status: "ATIVA", sens: "nao", criadaHa: 19, aprovadaHa: 16 },
  { nome: "Kátia Prado Exemplo", programa: "FAMILIAS", nascimento: data("1991-10-04"), status: "PRE_INSCRITA", convite: true, criadaHa: 2 },
];

const LEITE: Spec[] = [
  { nome: "Francisca Lima Exemplo", programa: "LEITE", nascimento: data("1984-05-30"), status: "ATIVA", criadaHa: 31, aprovadaHa: 28 },
  { nome: "Débora Rezende Exemplo", programa: "LEITE", nascimento: data("1993-09-12"), status: "ATIVA", imagem: "nao", criadaHa: 26, aprovadaHa: 23 },
  { homem: true, nome: "Marcos Vieira Exemplo", programa: "LEITE", nascimento: data("1977-01-19"), status: "ATIVA", criadaHa: 22, aprovadaHa: 20 },
  { nome: "Elaine Castro Exemplo", programa: "LEITE", nascimento: data("1998-12-01"), status: "LISTA_ESPERA", criadaHa: 9 },
];

// 50+: programa desativado (só volta a ser divulgado em 2027); fica o histórico.
const MAIS_50: Spec[] = [
  { homem: true, nome: "Antônio Ramos Exemplo", programa: "MAIS_50", nascimento: data("1962-05-14"), status: "DESLIGADA", criadaHa: 60 },
];

async function limparDados() {
  console.log("DEMO_REPOPULAR=sim: apagando os dados do banco de demonstração...");
  await prisma.$transaction([
    prisma.logAuditoria.deleteMany(),
    prisma.tentativaLogin.deleteMany(),
    prisma.sessao.deleteMany(),
    prisma.convite.deleteMany(),
    prisma.triagem.deleteMany(),
    prisma.pessoa.deleteMany(), // inscrições, família, consentimentos e observações caem em cascata
    prisma.opcaoLista.deleteMany(),
    // Programas criados à mão na demo saem; os 5 iniciais são restaurados por `garantirProgramas`.
    prisma.programa.deleteMany({ where: { codigo: null, nome: { notIn: Object.values(PROGRAMAS).map((p) => p.nome) } } }),
    prisma.usuario.deleteMany({ where: { email: { endsWith: "@exemplo.org" } } }),
  ]);
}

/** Garante os 5 programas da demonstração (nome, situação e ordem originais) e devolve os ids. */
async function garantirProgramas(): Promise<Record<ChavePrograma, string>> {
  const ids = {} as Record<ChavePrograma, string>;
  for (const [chave, p] of Object.entries(PROGRAMAS) as [ChavePrograma, (typeof PROGRAMAS)[ChavePrograma]][]) {
    const atual = await prisma.programa.findFirst({
      where: p.codigo ? { codigo: p.codigo } : { codigo: null, nome: { equals: p.nome, mode: "insensitive" } },
      select: { id: true },
    });
    const dados = { nome: p.nome, ativo: p.ativo, ordem: p.ordem };
    ids[chave] = atual
      ? (await prisma.programa.update({ where: { id: atual.id }, data: dados })).id
      : (await prisma.programa.create({ data: { ...dados, codigo: p.codigo } })).id;
  }
  return ids;
}

async function main() {
  const senha = process.env.DEMO_SENHA ?? "";
  if (senha.length < 10) throw new Error("Defina DEMO_SENHA (mínimo 10 caracteres) no .env.demo.local.");

  if (process.env.DEMO_REPOPULAR === "sim") {
    await limparDados();
  } else {
    const [pessoas, triagens] = await Promise.all([prisma.pessoa.count(), prisma.triagem.count()]);
    if (pessoas > 0 || triagens > 0) {
      throw new Error(
        "O banco já tem cadastros ou triagens: nada foi alterado. Para apagar e popular de novo, use DEMO_REPOPULAR=sim no .env.demo.local.",
      );
    }
  }

  // Usuários que vieram da produção (a branch do Neon herda o admin real).
  const reais = await prisma.usuario.findMany({ where: { NOT: { email: { endsWith: "@exemplo.org" } } }, select: { id: true } });
  if (reais.length > 0) {
    if (process.env.DEMO_REMOVER_USUARIOS_REAIS === "sim") {
      const ids = reais.map((u) => u.id);
      await prisma.$transaction([
        prisma.logAuditoria.deleteMany({ where: { usuarioId: { in: ids } } }),
        prisma.sessao.deleteMany({ where: { usuarioId: { in: ids } } }),
        prisma.usuario.deleteMany({ where: { id: { in: ids } } }),
      ]);
      console.log(`${reais.length} usuário(s) herdado(s) da produção removido(s) do banco de demo.`);
    } else {
      console.log(`Mantidos ${reais.length} usuário(s) herdado(s) (use DEMO_REMOVER_USUARIOS_REAIS=sim para removê-los).`);
    }
  }

  const hash = await gerarHashSenha(senha);
  const [admin, tecnico, equipe] = await Promise.all(
    (
      [
        ["Marina Souza Exemplo", "admin.demo@exemplo.org", "ADMIN"],
        ["Carlos Lima Exemplo", "tecnico.demo@exemplo.org", "TECNICO"],
        ["Patrícia Rocha Exemplo", "equipe.demo@exemplo.org", "EQUIPE"],
      ] as const
    ).map(([nome, email, papel]) =>
      prisma.usuario.upsert({
        where: { email },
        update: { nome, senhaHash: hash, papel, ativo: true, trocarSenha: false },
        create: { nome, email, senhaHash: hash, papel, criadoEm: haDias(60) },
      }),
    ),
  );

  await prisma.opcaoLista.createMany({
    data: [
      ...CRAS.map((nome) => ({ tipo: "CRAS" as const, nome })),
      ...UBS.map((nome) => ({ tipo: "UBS" as const, nome })),
      ...BAIRROS.map((nome) => ({ tipo: "BAIRRO_ATENDIDO" as const, nome })),
    ],
    skipDuplicates: true,
  });

  const programaId = await garantirProgramas();

  const logs: Prisma.LogAuditoriaCreateManyInput[] = [];
  const log = (usuarioId: string | null, acao: string, quando: Date, entidade?: string, entidadeId?: string) =>
    logs.push({ usuarioId, acao, entidade, entidadeId, criadoEm: quando });

  for (const [u, n] of [[admin, 60], [tecnico, 59], [equipe, 58]] as const) {
    if (u !== admin) log(admin.id, "CRIAR_USUARIO", haDias(n), "Usuario", u.id);
  }
  log(admin.id, "CRIAR_OPCAO", haDias(55), "OpcaoLista");

  // ---------------- Pessoas, inscrições, consentimentos, família ----------------
  const todos = [...SCFV, ...DECOLAGEM, ...FAMILIAS, ...LEITE, ...MAIS_50];
  const pessoaPorNome = new Map<string, string>();
  let seq = 0;
  const idsPessoa: string[] = [];

  for (const s of todos) {
    seq++;
    const crianca = s.programa === "SCFV";
    const sensivel = (s.sens ?? "sim") === "sim";
    const bairro = cyc(BAIRROS, seq);
    const hojeAnos = Math.floor((agora - s.nascimento.getTime()) / (365.25 * DIA));
    const ocupacao = cyc(["Diarista", "Auxiliar de limpeza", "Cozinheira", "Vendedora autônoma", "Costureira", "Cuidadora"], seq);
    const quando = haDias(s.criadaHa);
    const pessoa = await prisma.pessoa.create({
      data: {
        nomeCompleto: s.nome,
        nomeSocial: s.nomeSocial ?? null,
        cep: `0${1000 + seq}-0${(seq * 7) % 10}0`.slice(0, 9),
        logradouro: cyc(RUAS, seq),
        numero: String(10 + seq * 13),
        complemento: seq % 4 === 0 ? "Casa 2" : null,
        bairro,
        cidade: "Cidade Exemplo",
        uf: "SP",
        telefonePrincipal: fone(seq),
        telefoneSecundario: seq % 3 === 0 ? fone(500 + seq) : null,
        principalWhatsapp: seq % 5 !== 0,
        email: !crianca && seq % 2 === 0 ? `pessoa${seq}@exemplo.org` : null,
        dataNascimento: s.nascimento,
        escolaridade: crianca ? "FUNDAMENTAL_INCOMPLETO" : cyc(["FUNDAMENTAL_COMPLETO", "MEDIO_INCOMPLETO", "MEDIO_COMPLETO", "FUNDAMENTAL_INCOMPLETO"] as const, seq),
        estadoCivil: crianca ? "SOLTEIRO" : cyc(["SOLTEIRO", "CASADO", "UNIAO_ESTAVEL", "DIVORCIADO", "VIUVO"] as const, seq),
        rg: s.semCpf ? null : `${10 + seq}.${200 + seq}.${300 + seq}-${seq % 10}`,
        cpf: s.semCpf ? null : cpf(seq),
        cidadeNascimento: seq % 3 === 0 ? "Salvador" : "Cidade Exemplo",
        identidadeGenero: sensivel ? (crianca ? cyc(["HOMEM_CIS", "MULHER_CIS"] as const, seq) : s.homem ? "HOMEM_CIS" : "MULHER_CIS") : null,
        etnia: sensivel ? cyc(["PARDA", "PRETA", "BRANCA", "PARDA"] as const, seq) : null,
        trabalha: crianca ? null : seq % 4 !== 0,
        ocupacao: crianca ? null : seq % 4 !== 0 ? ocupacao : null,
        redeApoio: cyc([["FAMILIA"], ["FAMILIA", "ONG"], ["AMIGOS"], ["FAMILIA", "AMIGOS"]], seq),
        crasReferencia: cyc(CRAS, seq),
        recebeBeneficio: seq % 3 !== 0,
        beneficios: seq % 3 !== 0 ? cyc([["BOLSA_FAMILIA"], ["BOLSA_FAMILIA", "AUXILIO_GAS"], ["BPC"]], seq) : [],
        rendaFamiliarTotal: new Prisma.Decimal(cyc([850, 1320, 1650, 2100, 980, 1500], seq)),
        moradia: cyc(["ALUGADA", "PROPRIA", "ALUGADA", "OUTRO"] as const, seq),
        instalacoes: cyc([["AGUA", "LUZ", "ESGOTO", "INTERNET", "GAS"], ["AGUA", "LUZ", "GAS"], ["AGUA", "LUZ", "ESGOTO", "GAS"]], seq),
        meioTransporte: cyc([["ONIBUS_METRO_TREM"], ["A_PE"], ["ONIBUS_METRO_TREM", "A_PE"], ["BICICLETA"]], seq),
        despesasMensais: new Prisma.Decimal(cyc([1100, 1450, 1800, 900], seq)),
        docCertidaoNascimento: "SIM",
        docIdentidadeFoto: seq % 6 === 0 ? "NAO" : "SIM",
        docCpf: s.semCpf ? "NAO" : "SIM",
        docCartaoSus: "SIM",
        docCtps: crianca ? "NAO_SE_APLICA" : "SIM",
        lazer: cyc(["Passeio no parque", "Futebol com os vizinhos", "Assistir TV em família", "Igreja aos domingos"], seq),
        gruposParticipa: seq % 3 === 0 ? ["CONVIVENCIA"] : [],
        problemaSaude: sensivel ? seq % 5 === 0 : null,
        problemaSaudeQual: sensivel && seq % 5 === 0 ? "Hipertensão acompanhada na UBS" : null,
        deficiencia: sensivel ? false : null,
        ubsReferencia: cyc(UBS, seq),
        escola: crianca ? "E.M. Exemplo Jardim Esperança" : null,
        serie: crianca ? `${Math.max(1, hojeAnos - 5)}º ano` : null,
        periodoEscolar: crianca ? cyc(["MANHA", "TARDE", "MANHA", "INTEGRAL", "TARDE", "NAO_ESTUDA"] as const, seq) : null,
        origemCadastro: s.convite ? "CONVITE" : "PAINEL",
        criadoEm: quando,
        membrosFamilia: {
          create: crianca
            ? [
                { nome: s.responsavel!, parentesco: "Mãe", dataNascimento: data(`${1982 + (seq % 10)}-0${1 + (seq % 8)}-15`), trabalha: seq % 2 === 0, renda: new Prisma.Decimal(cyc([1320, 900, 1650], seq)) },
                { nome: `Irmão(ã) de ${s.nome.split(" ")[0]} Exemplo`, parentesco: "Irmão(ã)", dataNascimento: nasc(3 + (seq % 12)), trabalha: false, renda: null },
              ]
            : [
                { nome: `Filho(a) de ${s.nome.split(" ")[0]} Exemplo`, parentesco: "Filho(a)", dataNascimento: nasc(5 + (seq % 15)), trabalha: false, renda: null },
                ...(seq % 2 === 0 ? [{ nome: `Companheiro(a) de ${s.nome.split(" ")[0]} Exemplo`, parentesco: "Companheiro(a)", dataNascimento: nasc(30 + (seq % 10)), trabalha: true, renda: new Prisma.Decimal(1800) }] : []),
              ],
        },
      },
    });
    idsPessoa.push(pessoa.id);
    pessoaPorNome.set(`${s.nome}#${seq}`, pessoa.id);

    const aceitante = s.responsavel ?? s.nomeSocial ?? s.nome;
    const aceitoEm = haDias(s.criadaHa, 15);
    await prisma.consentimento.createMany({
      data: [
        { pessoaId: pessoa.id, tipo: "CONDICIONALIDADES", versaoTermo: VERSAO_TERMOS, aceito: true, nomeResponsavel: aceitante, aceitoEm },
        { pessoaId: pessoa.id, tipo: "DADOS_SENSIVEIS", versaoTermo: VERSAO_TERMOS, aceito: sensivel, nomeResponsavel: aceitante, aceitoEm },
        { pessoaId: pessoa.id, tipo: "USO_IMAGEM", versaoTermo: VERSAO_TERMOS, aceito: (s.imagem ?? "sim") === "sim", nomeResponsavel: aceitante, aceitoEm },
      ],
    });

    const insc = await prisma.inscricao.create({
      data: {
        pessoaId: pessoa.id,
        programaId: programaId[s.programa],
        ano: ANO,
        status: s.status,
        turno: s.status === "ATIVA" ? (s.turno ?? null) : null,
        cadastradaGerandoFalcoesEm: s.gf ? haDias(s.gf, 12) : null,
        aprovadoPorId: s.aprovadaHa ? (seq % 2 ? tecnico.id : equipe.id) : null,
        aprovadoEm: s.aprovadaHa ? haDias(s.aprovadaHa) : null,
        criadoEm: quando,
      },
    });
    if (s.convite) log(null, "CADASTRO_VIA_CONVITE", quando, "Pessoa", pessoa.id);
    else log(equipe.id, "CRIAR_PESSOA", quando, "Pessoa", pessoa.id);
    if (s.aprovadaHa) log(seq % 2 ? tecnico.id : equipe.id, "APROVAR_INSCRICAO", haDias(s.aprovadaHa), "Inscricao", insc.id);
    if (s.status === "LISTA_ESPERA") log(equipe.id, "ALTERAR_INSCRICAO", haDias(s.criadaHa - 1), "Inscricao", insc.id);
    if (s.status === "DESLIGADA") log(equipe.id, "ALTERAR_INSCRICAO", haDias(10), "Inscricao", insc.id);
    if (s.gf) log(equipe.id, "ALTERAR_INSCRICAO", haDias(s.gf, 12), "Inscricao", insc.id);
  }

  // Pessoa anonimizada (direito do titular): só ficam a inscrição e dados agregados.
  const anon = await prisma.pessoa.create({
    data: {
      nomeCompleto: "Cadastro anonimizado",
      telefonePrincipal: "",
      dataNascimento: new Date(Date.UTC(1990, 0, 1)),
      bairro: "Vila Nova Aurora",
      cidade: "Cidade Exemplo",
      uf: "SP",
      criadoEm: haDias(70),
      anonimizadaEm: haDias(12),
      inscricoes: { create: { programaId: programaId.DECOLAGEM, ano: ANO, status: "DESLIGADA", criadoEm: haDias(70) } },
    },
  });
  log(equipe.id, "CRIAR_PESSOA", haDias(70), "Pessoa", anon.id);
  log(admin.id, "ANONIMIZAR_PESSOA", haDias(12), "Pessoa", anon.id);

  // ---------------- Triagens e convites ----------------
  // Triagem de quem já virou cadastro pelo convite (convite usado) ou ainda aguarda (válido/expirado).
  type T = { nome: string; programa: ChavePrograma; status: StatusTriagem; bairro: string | null; origem: "SITE" | "WHATSAPP" | "INDICACAO" | "PRESENCIAL" | "OUTRO"; ha: number; obs?: string; convite?: "usado" | "valido" | "expirado"; pessoa?: string };
  const idDe = (nome: string, ordem = 0) => [...pessoaPorNome.entries()].filter(([k]) => k.startsWith(`${nome}#`))[ordem]?.[1];
  const triagens: T[] = [
    { nome: "Lucas Almeida Exemplo", programa: "SCFV", status: "APROVADA", bairro: "Jardim Esperança", origem: "INDICACAO", ha: 40, convite: "usado", pessoa: idDe("Lucas Almeida Exemplo") },
    { nome: "Helena Costa Exemplo", programa: "SCFV", status: "APROVADA", bairro: "Vila Nova Aurora", origem: "PRESENCIAL", ha: 38, convite: "usado", pessoa: idDe("Helena Costa Exemplo") },
    { nome: "Renata Barbosa Exemplo", programa: "DECOLAGEM", status: "APROVADA", bairro: "Parque das Flores", origem: "SITE", ha: 5, convite: "usado", pessoa: idDe("Renata Barbosa Exemplo") },
    { nome: "Luciana Duarte Exemplo", programa: "DECOLAGEM", status: "APROVADA", bairro: "Recanto Verde", origem: "WHATSAPP", ha: 17, convite: "usado", pessoa: idDe("Luciana Duarte Exemplo") },
    { nome: "Eduarda Lopes Exemplo", programa: "DECOLAGEM", status: "APROVADA", bairro: "Jardim Primavera", origem: "WHATSAPP", ha: 1, convite: "valido" },
    { nome: "Rafael Souza Exemplo", programa: "SCFV", status: "APROVADA", bairro: "Jardim Esperança", origem: "PRESENCIAL", ha: 20, convite: "expirado" },
    { nome: "Camila Nunes Exemplo", programa: "DECOLAGEM", status: "PENDENTE", bairro: "Vila Nova Aurora", origem: "SITE", ha: 1 },
    { nome: "Gustavo Lima Exemplo", programa: "SCFV", status: "PENDENTE", bairro: "Parque das Flores", origem: "INDICACAO", ha: 0 },
    { nome: "Bruno Cardoso Exemplo", programa: "MAIS_50", status: "FORA_DA_AREA", bairro: "Centro de Outra Cidade", origem: "SITE", ha: 9, obs: "Mora em outro município, fora da área de atendimento." },
    { nome: "Isabela Fontes Exemplo", programa: "SCFV", status: "LISTA_ESPERA", bairro: "Recanto Verde", origem: "PRESENCIAL", ha: 7, obs: "Aguardando vaga no turno da tarde." },
    { nome: "Paulo Henrique Exemplo", programa: "MAIS_50", status: "RECUSADA", bairro: "Jardim Primavera", origem: "OUTRO", ha: 14, obs: "Não tem o perfil do programa." },
    { nome: "Kátia Prado Exemplo", programa: "FAMILIAS", status: "APROVADA", bairro: "Jardim Esperança", origem: "INDICACAO", ha: 4, convite: "usado", pessoa: idDe("Kátia Prado Exemplo") },
    { nome: "Vera Lúcia Exemplo", programa: "LEITE", status: "PENDENTE", bairro: "Recanto Verde", origem: "PRESENCIAL", ha: 2 },
    { nome: "Otávio Santana Exemplo", programa: "LEITE", status: "APROVADA", bairro: "Vila Nova Aurora", origem: "WHATSAPP", ha: 3, convite: "valido" },
  ];
  let n = 0;
  for (const t of triagens) {
    n++;
    const criada = haDias(t.ha);
    const avaliada = t.status === "PENDENTE" ? null : haDias(Math.max(t.ha - 1, 0));
    const tri = await prisma.triagem.create({
      data: {
        nome: t.nome,
        telefone: fone(700 + n),
        cep: `0${2000 + n}-000`,
        bairro: t.bairro,
        programaId: programaId[t.programa],
        origem: t.origem,
        status: t.status,
        observacao: t.obs ?? null,
        avaliadoPorId: avaliada ? equipe.id : null,
        avaliadoEm: avaliada,
        criadoEm: criada,
      },
    });
    log(equipe.id, "CRIAR_TRIAGEM", criada, "Triagem", tri.id);
    if (avaliada) log(tecnico.id, "AVALIAR_TRIAGEM", avaliada, "Triagem", tri.id);
    if (t.convite) {
      const token = gerarToken();
      const c = await prisma.convite.create({
        data: {
          tokenHash: hashToken(token),
          programaId: programaId[t.programa],
          triagemId: tri.id,
          criadoPorId: equipe.id,
          criadoEm: avaliada ?? criada,
          expiraEm: t.convite === "usado" ? haDias(t.ha - 8) : t.convite === "valido" ? emDias(6) : haDias(3),
          usadoEm: t.convite === "usado" ? haDias(Math.max(t.ha - 2, 0)) : null,
          pessoaId: t.convite === "usado" ? (t.pessoa ?? null) : null,
        },
      });
      log(equipe.id, "GERAR_CONVITE", avaliada ?? criada, "Convite", c.id);
      if (t.convite === "valido") console.log(`Convite válido de demonstração (7 dias): /cadastro/${token}`);
    }
  }

  // ---------------- Observações técnicas (só ADMIN/TECNICO veem) ----------------
  const obs: [string, string, number][] = [
    [idDe("Joana Pereira Exemplo")!, "Relata sobrecarga com o cuidado de três filhos e dificuldade de renda. Encaminhada ao CRAS para revisão do cadastro único.", 30],
    [idDe("Miguel Ferreira Exemplo")!, "Família informa dificuldade de transporte nos dias de atendimento. Combinado reforçar contato com a mãe antes de cada encontro.", 25],
    [idDe("Maria das Dores Silva Exemplo")!, "Participou bem do primeiro grupo; demonstrou interesse em oficina de costura. Acompanhar frequência.", 18],
  ];
  for (const [pessoaId, texto, ha] of obs) {
    const o = await prisma.observacaoTecnica.create({ data: { pessoaId, texto, autorId: tecnico.id, criadoEm: haDias(ha) } });
    log(tecnico.id, "CRIAR_OBSERVACAO", haDias(ha), "ObservacaoTecnica", o.id);
  }

  for (const [u, ha] of [[admin, 2], [tecnico, 1], [equipe, 0]] as const) log(u.id, "LOGIN", haDias(ha, 9));
  log(admin.id, "EXPORTAR", haDias(6), "Pessoa");

  await prisma.logAuditoria.createMany({ data: logs });

  const [p, t, c, l] = await Promise.all([prisma.pessoa.count(), prisma.triagem.count(), prisma.convite.count(), prisma.logAuditoria.count()]);
  console.log(`Demonstração pronta: ${p} pessoas, ${t} triagens, ${c} convites, ${l} registros de auditoria.`);
  console.log("Usuários (senha = DEMO_SENHA): admin.demo@exemplo.org, tecnico.demo@exemplo.org, equipe.demo@exemplo.org");
}

main()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
