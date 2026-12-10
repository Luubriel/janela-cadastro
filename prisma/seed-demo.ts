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
import type { OrigemInteresse, PeriodoEscolar, StatusInscricao, StatusTriagem, Turno } from "../src/generated/prisma/enums";
import { gerarHashSenha } from "../src/lib/senha";
import { gerarToken, hashToken } from "../src/lib/token";
import { VERSAO_TERMOS } from "../src/lib/termos";

verificarBancoDemo();

// `?schema=` na URL (como no Prisma CLI) permite testar o seed num schema separado do Postgres local.
const schemaDaUrl = process.env.DATABASE_URL ? (new URL(process.env.DATABASE_URL).searchParams.get("schema") ?? undefined) : undefined;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }, schemaDaUrl ? { schema: schemaDaUrl } : undefined),
});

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
/** NIS válido (dígito verificador do PIS/PASEP) gerado a partir de um número; fictício. */
function nis(n: number) {
  const base = String(1200000000 + ((n * 104729 + 7) % 799999999)).slice(0, 10).split("").map(Number);
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const resto = 11 - (base.reduce((s, d, i) => s + d * pesos[i], 0) % 11);
  const t = [...base, resto >= 10 ? 0 : resto].join("");
  return `${t.slice(0, 3)}.${t.slice(3, 8)}.${t.slice(8, 10)}-${t.slice(10)}`;
}
const fone = (n: number) => `(11) 90000-${String(n).padStart(4, "0")}`;
const cyc = <T>(a: T[], i: number) => a[i % a.length];

const BAIRROS = ["Jardim Esperança", "Vila Nova Aurora", "Parque das Flores", "Recanto Verde", "Jardim Primavera", "Sítio das Madres"];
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

/** Criança participante (#44): Pessoa simples ligada ao responsável, inscrita no SCFV. */
type Crianca = {
  nome: string;
  nascimento: Date;
  periodo: PeriodoEscolar; // turno/horário da escola
  turnoDesejado: Turno;
  motivo: string[]; // códigos de MOTIVOS_PROCURA_SCFV (lista provisória)
  motivoOutro?: string;
  semNis?: boolean; // NIS ainda não trazido (aparece "NIS pendente", #48)
  condicao?: string; // condição de saúde ou alergia (#49)
  status?: StatusInscricao; // sem status: ainda não inscrita no SCFV
  turno?: Turno; // turno escolhido ao inscrever
  aprovadaHa?: number;
};

/** Ficha do RESPONSÁVEL (adulto). `programa`: inscrição do próprio responsável (opcional). */
type Spec = {
  nome: string;
  nascimento: Date;
  programa?: ChavePrograma;
  status?: StatusInscricao;
  criancas?: Crianca[];
  sens?: Consent; // dados sensíveis
  imagem?: Consent; // uso de imagem (vale para as crianças)
  gf?: number; // Decolagem: lançada na Gerando Falcões há N dias
  convite?: boolean; // veio pelo link do convite
  semCpf?: boolean;
  nomeSocial?: string;
  homem?: boolean; // identidade de gênero fictícia coerente com o nome
  criadaHa: number;
  aprovadaHa?: number;
};

// Famílias do SCFV: o cadastro é da mãe/responsável; as crianças estão na composição familiar.
const SCFV: Spec[] = [
  { nome: "Fernanda Almeida Exemplo", nascimento: data("1988-03-14"), convite: true, criadaHa: 38, criancas: [
    { nome: "Lucas Almeida Exemplo", nascimento: nasc(8, 3), periodo: "TARDE", turnoDesejado: "MANHA", motivo: ["ISOLAMENTO"], status: "ATIVA", turno: "MANHA", aprovadaHa: 35 },
  ] },
  { nome: "Juliana Costa Exemplo", nascimento: data("1990-07-02"), convite: true, criadaHa: 36, criancas: [
    { nome: "Helena Costa Exemplo", nascimento: nasc(7, 1), periodo: "TARDE", turnoDesejado: "MANHA", motivo: ["VIOLENCIA_NEGLIGENCIA"], status: "ATIVA", turno: "MANHA", aprovadaHa: 33, condicao: "Alergia a amendoim" },
    { nome: "Rafael Costa Exemplo", nascimento: nasc(10, 2), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["VIOLENCIA_NEGLIGENCIA", "FORA_DA_ESCOLA"], status: "ATIVA", turno: "TARDE", aprovadaHa: 33 },
  ] },
  { nome: "Rosana Ferreira Exemplo", nascimento: data("1984-11-20"), criadaHa: 34, criancas: [
    { nome: "Miguel Ferreira Exemplo", nascimento: nasc(10, 5), periodo: "TARDE", turnoDesejado: "MANHA", motivo: ["TRABALHO_INFANTIL"], status: "ATIVA", turno: "MANHA", aprovadaHa: 31 },
  ] },
  { nome: "Adriana Ribeiro Exemplo", nascimento: data("1993-05-09"), imagem: "nao", criadaHa: 33, criancas: [
    { nome: "Alice Ribeiro Exemplo", nascimento: nasc(6, 8), periodo: "TARDE", turnoDesejado: "MANHA", motivo: ["OUTROS"], motivoOutro: "Mãe trabalha o dia todo e a criança fica sozinha no contraturno", status: "ATIVA", turno: "MANHA", aprovadaHa: 30 },
  ] },
  { nome: "Cristiane Santos Exemplo", nascimento: data("1986-01-30"), criadaHa: 30, criancas: [
    { nome: "Davi Santos Exemplo", nascimento: nasc(9, 2), periodo: "TARDE", turnoDesejado: "MANHA", motivo: ["ISOLAMENTO"], status: "ATIVA", turno: "MANHA", aprovadaHa: 27 },
    { nome: "Laura Santos Exemplo", nascimento: nasc(11, 4), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["ISOLAMENTO"], status: "ATIVA", turno: "TARDE", aprovadaHa: 27 },
  ] },
  { nome: "Eliane Carvalho Exemplo", nascimento: data("1991-09-17"), imagem: "nao", criadaHa: 26, criancas: [
    { nome: "Pedro Carvalho Exemplo", nascimento: nasc(8, 9), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["MEDIDA_PROTECAO_ECA"], status: "ATIVA", turno: "TARDE", aprovadaHa: 22 },
  ] },
  // Responsável também inscrita no Programa do Leite.
  { nome: "Patrícia Gomes Exemplo", nascimento: data("1987-12-03"), programa: "LEITE", status: "ATIVA", aprovadaHa: 20, criadaHa: 24, criancas: [
    { nome: "Sofia Gomes Exemplo", nascimento: nasc(7, 6), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["DEFICIENCIA"], status: "ATIVA", turno: "TARDE", aprovadaHa: 20 },
  ] },
  { nome: "Viviane Nascimento Exemplo", nascimento: data("1982-04-25"), criadaHa: 21, criancas: [
    { nome: "Arthur Nascimento Exemplo", nascimento: nasc(10, 1), periodo: "INTEGRAL", turnoDesejado: "TARDE", motivo: ["FORA_DA_ESCOLA"], status: "ATIVA", turno: "TARDE", aprovadaHa: 18, condicao: "Asma (usa bombinha)" },
  ] },
  // Lista de espera: na ficha da criança aparece "Ativar" com o turno desejado já sugerido.
  { nome: "Daniele Barros Exemplo", nascimento: data("1995-08-11"), sens: "nao", criadaHa: 4, criancas: [
    { nome: "Valentina Barros Exemplo", nascimento: nasc(6, 2), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["ISOLAMENTO"], status: "LISTA_ESPERA" },
  ] },
  // Família recém-cadastrada pelo link: as crianças ainda não foram inscritas ("Inscrever no SCFV" na ficha);
  // Kauã tem 12 anos (aviso de faixa etária).
  { nome: "Simone Martins Exemplo", nascimento: data("1989-02-27"), convite: true, criadaHa: 1, criancas: [
    { nome: "Isabela Martins Exemplo", nascimento: nasc(8, 0), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["ISOLAMENTO"], semNis: true },
    { nome: "Kauã Martins Exemplo", nascimento: nasc(12, 1), periodo: "MANHA", turnoDesejado: "TARDE", motivo: ["ISOLAMENTO"] },
  ] },
];

const DECOLAGEM: Spec[] = [
  { nome: "Joana Pereira Exemplo", programa: "DECOLAGEM", nascimento: data("1985-04-12"), status: "ATIVA", gf: 20, criadaHa: 40, aprovadaHa: 36 },
  { nome: "Maria das Dores Silva Exemplo", programa: "DECOLAGEM", nascimento: data("1978-09-03"), status: "ATIVA", gf: 18, criadaHa: 39, aprovadaHa: 35 },
  { nome: "Aline Moreira Exemplo", programa: "DECOLAGEM", nascimento: data("1992-01-27"), status: "ATIVA", sens: "nao", criadaHa: 32, aprovadaHa: 29 },
  { nome: "Cláudia Teixeira Exemplo", programa: "DECOLAGEM", nascimento: data("1980-06-18"), status: "ATIVA", nomeSocial: "Cléo Teixeira", criadaHa: 29, aprovadaHa: 26 },
  { nome: "Sandra Oliveira Exemplo", programa: "DECOLAGEM", nascimento: data("1975-11-30"), status: "ATIVA", gf: 12, criadaHa: 25, aprovadaHa: 21 },
  { nome: "Renata Barbosa Exemplo", programa: "DECOLAGEM", nascimento: data("1996-03-08"), status: "ATIVA", sens: "nao", convite: true, criadaHa: 3, aprovadaHa: 2 },
  { nome: "Luciana Duarte Exemplo", programa: "DECOLAGEM", nascimento: data("1988-08-21"), status: "LISTA_ESPERA", convite: true, criadaHa: 15 },
  { nome: "Tânia Mendes Exemplo", programa: "DECOLAGEM", nascimento: data("1983-12-05"), status: "DESLIGADA", imagem: "nao", criadaHa: 45, aprovadaHa: 42 },
  // Homem no Decolagem (#54): participa na ONG, mas na ficha aparece o aviso de que não vai para a GF.
  { homem: true, nome: "Rogério Alves Exemplo", programa: "DECOLAGEM", nascimento: data("1987-05-05"), status: "ATIVA", criadaHa: 12, aprovadaHa: 11 },
  // Mesmo nome e nascimento de Joana Pereira Exemplo, sem CPF e ainda sem inscrição: na ficha, o alerta de
  // possível duplicidade aparece junto do "Inscrever".
  { nome: "Joana Pereira Exemplo", programa: "DECOLAGEM", nascimento: data("1985-04-12"), semCpf: true, criadaHa: 2 },
];

// Famílias: cadastro geral, para quem fica sem programa se outro encerrar.
const FAMILIAS: Spec[] = [
  { nome: "Rosa Maria Exemplo", programa: "FAMILIAS", nascimento: data("1979-02-10"), status: "ATIVA", criadaHa: 27, aprovadaHa: 24 },
  { homem: true, nome: "Josué Batista Exemplo", programa: "FAMILIAS", nascimento: data("1986-07-22"), status: "ATIVA", sens: "nao", criadaHa: 19, aprovadaHa: 16 },
  { nome: "Kátia Prado Exemplo", programa: "FAMILIAS", nascimento: data("1991-10-04"), status: "ATIVA", convite: true, criadaHa: 2, aprovadaHa: 1 },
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

// Usuários fictícios: login terminado em ".demo" (#40) ou e-mail @exemplo.org (inclui os antigos
// tecnico.demo e equipe.demo, que saem no DEMO_REPOPULAR).
const USUARIOS_DEMO = { OR: [{ usuario: { endsWith: ".demo" } }, { email: { endsWith: "@exemplo.org" } }] };

async function limparDados() {
  console.log("DEMO_REPOPULAR=sim: apagando os dados do banco de demonstração...");
  await prisma.$transaction([
    prisma.logAuditoria.deleteMany(),
    prisma.tentativaLogin.deleteMany(),
    prisma.envioTriagemPublica.deleteMany(),
    prisma.sessao.deleteMany(),
    prisma.convite.deleteMany(),
    prisma.triagem.deleteMany(),
    prisma.pessoa.deleteMany(), // inscrições, família, consentimentos e observações caem em cascata
    prisma.opcaoLista.deleteMany(),
    // Programas criados à mão na demo saem; os 5 iniciais são restaurados por `garantirProgramas`.
    prisma.programa.deleteMany({ where: { codigo: null, nome: { notIn: Object.values(PROGRAMAS).map((p) => p.nome) } } }),
    prisma.usuario.deleteMany({ where: USUARIOS_DEMO }),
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
  const reais = await prisma.usuario.findMany({ where: { NOT: USUARIOS_DEMO }, select: { id: true } });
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
  // Login por nome de usuário (#40); o e-mail é opcional (a Patrícia não tem).
  const [admin, colaborador, patricia] = await Promise.all(
    (
      [
        ["Marina Souza Exemplo", "admin.demo", "admin.demo@exemplo.org", "ADMIN"],
        ["Carlos Lima Exemplo", "colaborador.demo", "colaborador.demo@exemplo.org", "COLABORADOR"],
        ["Patrícia Rocha Exemplo", "patricia.demo", null, "COLABORADOR"],
      ] as const
    ).map(([nome, usuario, email, papel]) =>
      prisma.usuario.upsert({
        where: { usuario },
        update: { nome, email, senhaHash: hash, papel, ativo: true, trocarSenha: false },
        create: { nome, usuario, email, senhaHash: hash, papel, criadoEm: haDias(60) },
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

  for (const [u, n] of [[admin, 60], [colaborador, 59], [patricia, 58]] as const) {
    if (u !== admin) log(admin.id, "CRIAR_USUARIO", haDias(n), "Usuario", u.id);
  }
  log(admin.id, "CRIAR_OPCAO", haDias(55), "OpcaoLista");

  // ---------------- Responsáveis, crianças, inscrições, consentimentos, família ----------------
  const todos = [...SCFV, ...DECOLAGEM, ...FAMILIAS, ...LEITE, ...MAIS_50];
  const pessoaPorNome = new Map<string, string>();
  let seq = 0;
  let seqCrianca = 0;

  const inscrever = async (
    pessoaId: string,
    programa: ChavePrograma,
    status: StatusInscricao,
    quando: Date,
    extra: { turno?: Turno; gf?: number; aprovadaHa?: number; n: number },
  ) => {
    const aprovador = extra.n % 2 ? colaborador.id : patricia.id;
    const insc = await prisma.inscricao.create({
      data: {
        pessoaId,
        programaId: programaId[programa],
        ano: ANO,
        status,
        turno: status === "ATIVA" ? (extra.turno ?? null) : null,
        cadastradaGerandoFalcoesEm: extra.gf ? haDias(extra.gf, 12) : null,
        aprovadoPorId: extra.aprovadaHa ? aprovador : null,
        aprovadoEm: extra.aprovadaHa ? haDias(extra.aprovadaHa) : null,
        // Um passo só: quem nasce ativa é inscrita no mesmo momento em que é ativada.
        criadoEm: extra.aprovadaHa ? haDias(extra.aprovadaHa) : quando,
      },
    });
    if (extra.aprovadaHa) log(aprovador, "APROVAR_INSCRICAO", haDias(extra.aprovadaHa), "Inscricao", insc.id);
    else log(patricia.id, "ALTERAR_INSCRICAO", quando, "Inscricao", insc.id);
    if (status === "DESLIGADA") log(patricia.id, "ALTERAR_INSCRICAO", haDias(5), "Inscricao", insc.id);
    if (extra.gf) log(patricia.id, "ALTERAR_INSCRICAO", haDias(extra.gf, 12), "Inscricao", insc.id);
  };

  for (const s of todos) {
    seq++;
    const sensivel = (s.sens ?? "sim") === "sim";
    const bairro = cyc(BAIRROS, seq);
    const ocupacao = cyc(["Diarista", "Auxiliar de limpeza", "Cozinheira", "Vendedora autônoma", "Costureira", "Cuidadora"], seq);
    const quando = haDias(s.criadaHa);
    const primeiro = s.nome.split(" ")[0];
    const origem = s.convite ? "CONVITE" : "PAINEL";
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
        email: seq % 2 === 0 ? `pessoa${seq}@exemplo.org` : null,
        dataNascimento: s.nascimento,
        escolaridade: cyc(["FUNDAMENTAL_COMPLETO", "MEDIO_INCOMPLETO", "MEDIO_COMPLETO", "FUNDAMENTAL_INCOMPLETO"] as const, seq),
        estadoCivil: cyc(["SOLTEIRO", "CASADO", "UNIAO_ESTAVEL", "DIVORCIADO", "VIUVO"] as const, seq),
        rg: s.semCpf ? null : `${10 + seq}.${200 + seq}.${300 + seq}-${seq % 10}`,
        cpf: s.semCpf ? null : cpf(seq),
        nis: seq % 3 === 0 ? null : nis(seq),
        cidadeNascimento: seq % 3 === 0 ? "Salvador" : "Cidade Exemplo",
        identidadeGenero: sensivel ? (s.homem ? "HOMEM_CIS" : "MULHER_CIS") : null,
        etnia: sensivel ? cyc(["PARDA", "PRETA", "BRANCA", "PARDA"] as const, seq) : null,
        trabalha: seq % 4 !== 0,
        ocupacao: seq % 4 !== 0 ? ocupacao : null,
        redeApoio: cyc([["FAMILIA"], ["FAMILIA", "ONG"], ["AMIGOS"], ["FAMILIA", "AMIGOS"]], seq),
        gruposParticipa: seq % 3 === 0 ? ["CONVIVENCIA"] : [],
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
        docCtps: "SIM",
        problemaSaude: sensivel ? seq % 5 === 0 : null,
        problemaSaudeQual: sensivel && seq % 5 === 0 ? "Hipertensão acompanhada na UBS" : null,
        deficiencia: sensivel ? false : null,
        ubsReferencia: cyc(UBS, seq),
        lazer: cyc(["Passeio no parque", "Futebol com os vizinhos", "Assistir TV em família", "Igreja aos domingos"], seq),
        origemCadastro: origem,
        criadoEm: quando,
      },
    });
    pessoaPorNome.set(`${s.nome}#${seq}`, pessoa.id);

    // Composição familiar: crianças participantes (Pessoa própria, ligada ao responsável) e demais membros.
    for (const c of s.criancas ?? []) {
      seqCrianca++;
      const anos = Math.floor((agora - c.nascimento.getTime()) / (365.25 * DIA));
      const crianca = await prisma.pessoa.create({
        data: {
          responsavelId: pessoa.id,
          nomeCompleto: c.nome,
          telefonePrincipal: "",
          dataNascimento: c.nascimento,
          escola: cyc(["E.M. Exemplo Jardim Esperança", "E.E. Exemplo Vila Nova", "E.M. Exemplo Recanto Verde"], seqCrianca),
          serie: `${Math.min(9, Math.max(1, anos - 5))}º ano`,
          periodoEscolar: c.periodo,
          turnoDesejado: c.turnoDesejado,
          nis: c.semNis ? null : nis(100 + seqCrianca),
          condicaoSaude: Boolean(c.condicao), // guardada mesmo sem o consentimento (#49)
          condicaoSaudeQual: c.condicao ?? null,
          motivoProcura: c.motivo,
          motivoProcuraOutro: c.motivoOutro ?? null,
          origemCadastro: origem,
          criadoEm: quando,
        },
      });
      pessoaPorNome.set(`${c.nome}#c${seqCrianca}`, crianca.id);
      await prisma.membroFamiliar.create({
        data: { pessoaId: pessoa.id, nome: c.nome, parentesco: "Filho(a)", dataNascimento: c.nascimento, trabalha: false, criancaId: crianca.id },
      });
      if (c.status) {
        await inscrever(crianca.id, "SCFV", c.status, quando, { turno: c.turno, aprovadaHa: c.aprovadaHa, n: seqCrianca });
      }
    }
    const outros = s.criancas
      ? [{ nome: `Bebê de ${primeiro} Exemplo`, parentesco: "Filho(a)", dataNascimento: nasc(2), trabalha: false }]
      : [
          { nome: `Filho(a) de ${primeiro} Exemplo`, parentesco: "Filho(a)", dataNascimento: nasc(5 + (seq % 15)), trabalha: false },
          ...(seq % 2 === 0
            ? [{ nome: `Companheiro(a) de ${primeiro} Exemplo`, parentesco: "Companheiro(a)", dataNascimento: nasc(30 + (seq % 10)), trabalha: true }]
            : []),
        ];
    await prisma.membroFamiliar.createMany({ data: outros.map((m) => ({ ...m, pessoaId: pessoa.id })) });

    const aceitante = s.nomeSocial ?? s.nome;
    const aceitoEm = haDias(s.criadaHa, 15);
    await prisma.consentimento.createMany({
      data: [
        { pessoaId: pessoa.id, tipo: "CONDICIONALIDADES", versaoTermo: VERSAO_TERMOS, aceito: true, nomeResponsavel: aceitante, aceitoEm },
        { pessoaId: pessoa.id, tipo: "DADOS_SENSIVEIS", versaoTermo: VERSAO_TERMOS, aceito: sensivel, nomeResponsavel: aceitante, aceitoEm },
        { pessoaId: pessoa.id, tipo: "USO_IMAGEM", versaoTermo: VERSAO_TERMOS, aceito: (s.imagem ?? "sim") === "sim", nomeResponsavel: aceitante, aceitoEm },
      ],
    });

    if (s.convite) log(null, "CADASTRO_VIA_CONVITE", quando, "Pessoa", pessoa.id);
    else log(patricia.id, "CRIAR_PESSOA", quando, "Pessoa", pessoa.id);
    if (s.programa && s.status) {
      await inscrever(pessoa.id, s.programa, s.status, quando, { gf: s.gf, aprovadaHa: s.aprovadaHa, n: seq });
    }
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
  log(patricia.id, "CRIAR_PESSOA", haDias(70), "Pessoa", anon.id);
  log(admin.id, "ANONIMIZAR_PESSOA", haDias(12), "Pessoa", anon.id);

  // ---------------- Triagens e convites ----------------
  // Sem programa (#46). Cada triagem gera no máximo um cadastro (Triagem.pessoaId): pelo link da ficha
  // (convite usado) ou pelo modo entrevista ("Preencher cadastro agora", cadastro: "entrevista").
  // Algumas chegaram pelo formulário público (site: true). Localização: Taboão da Serra mostra o bairro;
  // fora de Taboão, só a cidade.
  type T = {
    nome: string;
    status: StatusTriagem;
    cidade: string | null;
    bairro: string | null;
    semCep?: boolean;
    origem: OrigemInteresse;
    ha: number;
    site?: boolean;
    motivo?: string;
    obs?: string;
    convite?: "usado" | "valido" | "expirado";
    entrevista?: boolean;
    pessoa?: string;
  };
  const idDe = (nome: string, ordem = 0) => [...pessoaPorNome.entries()].filter(([k]) => k.startsWith(`${nome}#`))[ordem]?.[1];
  const TABOAO = "Taboão da Serra";
  const triagens: T[] = [
    { nome: "Fernanda Almeida Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Jardim Esperança", origem: "INDICACAO", ha: 40, convite: "usado", pessoa: idDe("Fernanda Almeida Exemplo") },
    { nome: "Juliana Costa Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Vila Nova Aurora", origem: "PRESENCIAL", ha: 38, convite: "usado", pessoa: idDe("Juliana Costa Exemplo") },
    { nome: "Rosana Ferreira Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Recanto Verde", origem: "PLACA", ha: 35, entrevista: true, pessoa: idDe("Rosana Ferreira Exemplo") },
    { nome: "Patrícia Gomes Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Parque das Flores", origem: "REDE_SOCIAL", ha: 25, entrevista: true, pessoa: idDe("Patrícia Gomes Exemplo") },
    { nome: "Rosa Maria Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Jardim Primavera", origem: "INDICACAO", ha: 28, entrevista: true, pessoa: idDe("Rosa Maria Exemplo") },
    { nome: "Simone Martins Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Recanto Verde", origem: "SITE", ha: 3, site: true, motivo: "Atividade para meus filhos no contraturno da escola.", convite: "usado", pessoa: idDe("Simone Martins Exemplo") },
    { nome: "Renata Barbosa Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Parque das Flores", origem: "SITE", ha: 5, site: true, motivo: "Curso para voltar a trabalhar.", convite: "usado", pessoa: idDe("Renata Barbosa Exemplo") },
    { nome: "Luciana Duarte Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Recanto Verde", origem: "WHATSAPP", ha: 17, convite: "usado", pessoa: idDe("Luciana Duarte Exemplo") },
    { nome: "Kátia Prado Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Jardim Esperança", origem: "INDICACAO", ha: 4, convite: "usado", pessoa: idDe("Kátia Prado Exemplo") },
    // Aprovadas aguardando o cadastro: link válido, link expirado e nenhum link (aparece "Preencher cadastro agora").
    { nome: "Eduarda Lopes Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Jardim Primavera", origem: "REDE_SOCIAL", ha: 1, site: true, convite: "valido" },
    { nome: "Rafaela Souza Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Jardim Esperança", origem: "PRESENCIAL", ha: 20, convite: "expirado" },
    { nome: "Otávio Santana Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Vila Nova Aurora", origem: "WHATSAPP", ha: 3, convite: "valido" },
    { nome: "Larissa Prates Exemplo", status: "APROVADA", cidade: TABOAO, bairro: "Recanto Verde", origem: "PLACA", ha: 2 },
    // Pendentes, por ordem de chegada (a mais antiga primeiro).
    { nome: "Vera Lúcia Exemplo", status: "PENDENTE", cidade: TABOAO, bairro: "Recanto Verde", origem: "PRESENCIAL", ha: 2 },
    { nome: "Camila Nunes Exemplo", status: "PENDENTE", cidade: TABOAO, bairro: "Vila Nova Aurora", origem: "SITE", ha: 1, site: true, motivo: "Vaga no projeto para meu filho de 9 anos." },
    { nome: "Gustavo Lima Exemplo", status: "PENDENTE", cidade: TABOAO, bairro: "Parque das Flores", origem: "INDICACAO", ha: 0 },
    { nome: "Tereza Aquino Exemplo", status: "PENDENTE", cidade: "Embu das Artes", bairro: "Jardim Exemplo", origem: "REDE_SOCIAL", ha: 0, site: true, motivo: "Quero saber das atividades para mulheres." },
    { nome: "Sérgio Moura Exemplo", status: "PENDENTE", cidade: TABOAO, bairro: null, origem: "PLACA", ha: 0, site: true },
    // Demais resultados.
    { nome: "Bruno Cardoso Exemplo", status: "FORA_DA_AREA", cidade: "São Paulo", bairro: "Bairro de Outra Cidade", origem: "SITE", ha: 9, site: true, obs: "Mora em outro município, fora da área de atendimento." },
    { nome: "Isabela Fontes Exemplo", status: "LISTA_ESPERA", cidade: TABOAO, bairro: "Recanto Verde", origem: "PRESENCIAL", ha: 7, obs: "Aguardando vaga no turno da tarde." },
    { nome: "Paulo Henrique Exemplo", status: "RECUSADA", cidade: TABOAO, bairro: "Jardim Primavera", origem: "OUTRO", ha: 14, obs: "Procurava um serviço que a ONG não oferece; orientado a procurar o CRAS." },
    // Sem CEP e com o bairro digitado sem acento nem maiúsculas: mostra o selo "Sítio das Madres" (#50).
    { nome: "Denise Rocha Exemplo", status: "PENDENTE", cidade: TABOAO, bairro: "sitio das madres", semCep: true, origem: "PRESENCIAL", ha: 0 },
  ];
  let n = 0;
  for (const t of triagens) {
    n++;
    const criada = haDias(t.ha, 8 + (n % 6)); // horários diferentes: a fila mostra a ordem de chegada
    const avaliada = t.status === "PENDENTE" ? null : haDias(Math.max(t.ha - 1, 0));
    const tri = await prisma.triagem.create({
      data: {
        nome: t.nome,
        telefone: fone(700 + n),
        cep: t.semCep ? null : t.cidade === TABOAO ? `0${6750 + n}-000` : t.cidade ? `0${6800 + n}-000` : null,
        cidade: t.cidade,
        bairro: t.bairro,
        motivo: t.motivo ?? null,
        origem: t.origem,
        enviadaPeloSite: t.site ?? false,
        status: t.status,
        observacao: t.obs ?? null,
        avaliadoPorId: avaliada ? patricia.id : null,
        avaliadoEm: avaliada,
        pessoaId: t.pessoa ?? null,
        criadoEm: criada,
      },
    });
    if (t.site) log(null, "TRIAGEM_PELO_SITE", criada, "Triagem", tri.id);
    else log(patricia.id, "CRIAR_TRIAGEM", criada, "Triagem", tri.id);
    if (avaliada) log(colaborador.id, "AVALIAR_TRIAGEM", avaliada, "Triagem", tri.id);
    if (t.convite) {
      const token = gerarToken();
      const c = await prisma.convite.create({
        data: {
          tokenHash: hashToken(token),
          triagemId: tri.id,
          criadoPorId: patricia.id,
          criadoEm: avaliada ?? criada,
          expiraEm: t.convite === "usado" ? haDias(t.ha - 8) : t.convite === "valido" ? emDias(6) : haDias(3),
          usadoEm: t.convite === "usado" ? haDias(Math.max(t.ha - 2, 0)) : null,
          pessoaId: t.convite === "usado" ? (t.pessoa ?? null) : null,
        },
      });
      log(patricia.id, "GERAR_CONVITE", avaliada ?? criada, "Convite", c.id);
      if (t.convite === "valido") console.log(`Convite válido de demonstração (7 dias): /cadastro/${token}`);
    }
  }

  // ---------------- Observações técnicas (todos os usuários veem) ----------------
  const obs: [string, string, number][] = [
    [idDe("Joana Pereira Exemplo")!, "Relata sobrecarga com o cuidado de três filhos e dificuldade de renda. Encaminhada ao CRAS para revisão do cadastro único.", 30],
    [idDe("Rosana Ferreira Exemplo")!, "Família informa dificuldade de transporte nos dias de atendimento. Combinado reforçar contato com a mãe antes de cada encontro.", 25],
    [idDe("Maria das Dores Silva Exemplo")!, "Participou bem do primeiro grupo; demonstrou interesse em oficina de costura. Acompanhar frequência.", 18],
  ];
  for (const [pessoaId, texto, ha] of obs) {
    const o = await prisma.observacaoTecnica.create({ data: { pessoaId, texto, autorId: colaborador.id, criadoEm: haDias(ha) } });
    log(colaborador.id, "CRIAR_OBSERVACAO", haDias(ha), "ObservacaoTecnica", o.id);
  }

  for (const [u, ha] of [[admin, 2], [colaborador, 1], [patricia, 0]] as const) log(u.id, "LOGIN", haDias(ha, 9));
  log(admin.id, "EXPORTAR", haDias(6), "Pessoa");

  await prisma.logAuditoria.createMany({ data: logs });

  const [p, t, c, l] = await Promise.all([prisma.pessoa.count(), prisma.triagem.count(), prisma.convite.count(), prisma.logAuditoria.count()]);
  console.log(`Demonstração pronta: ${p} pessoas, ${t} triagens, ${c} convites, ${l} registros de auditoria.`);
  console.log("Usuários (senha = DEMO_SENHA): admin.demo (Administrador), colaborador.demo e patricia.demo (Colaboradores)");
}

main()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
