// Converte a ficha gravada no banco nos valores (strings) que o formulário trabalha.

import type { Prisma } from "@/generated/prisma/client";
import { DADOS_INICIAIS, type DadosCadastro, type TriEstado } from "@/lib/cadastro";
import { reaisParaMoeda } from "@/lib/mascaras";

export type PessoaComMembros = Prisma.PessoaGetPayload<{
  include: { membrosFamilia: { include: { crianca: true } } };
}>;

const tri = (v: boolean | null): TriEstado => (v === null ? "" : v ? "SIM" : "NAO");
const data = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
/** Decimal salvo -> "1.500,00", o formato do campo em R$ (zero fica "0,00"). */
const dinheiro = (v: { toFixed: (n: number) => string } | null) => (v === null ? "" : (reaisParaMoeda(v.toFixed(2)) ?? ""));

/** Ficha do responsável (com as crianças participantes da composição familiar) para o formulário de edição. */
export function pessoaParaDados(p: PessoaComMembros, dadosSensiveisAceito: boolean): DadosCadastro {
  return {
    ...DADOS_INICIAIS,
    nomeCompleto: p.nomeCompleto,
    nomeSocial: p.nomeSocial ?? "",
    cep: p.cep ?? "",
    logradouro: p.logradouro ?? "",
    numero: p.numero ?? "",
    complemento: p.complemento ?? "",
    bairro: p.bairro ?? "",
    cidade: p.cidade ?? "",
    uf: p.uf ?? "",
    telefonePrincipal: p.telefonePrincipal,
    principalWhatsapp: p.principalWhatsapp ? "SIM" : "NAO",
    telefoneSecundario: p.telefoneSecundario ?? "",
    email: p.email ?? "",
    dataNascimento: data(p.dataNascimento),
    escolaridade: p.escolaridade ?? "",
    estadoCivil: p.estadoCivil ?? "",
    rg: p.rg ?? "",
    cpf: p.cpf ?? "",
    nis: p.nis ?? "",
    cidadeNascimento: p.cidadeNascimento ?? "",
    identidadeGenero: p.identidadeGenero ?? "",
    etnia: p.etnia ?? "",
    trabalha: tri(p.trabalha),
    ocupacao: p.ocupacao ?? "",
    membros: p.membrosFamilia.map((m) => {
      const c = m.crianca;
      return {
        nome: m.nome,
        parentesco: m.parentesco,
        dataNascimento: data(m.dataNascimento),
        trabalha: tri(m.trabalha),
        participa: c !== null,
        criancaId: c?.id ?? "",
        escola: c?.escola ?? "",
        serie: c?.serie ?? "",
        periodoEscolar: c?.periodoEscolar ?? "",
        turnoDesejado: c?.turnoDesejado ?? "",
        nis: c?.nis ?? "",
        condicaoSaude: tri(c?.condicaoSaude ?? null),
        condicaoSaudeQual: c?.condicaoSaudeQual ?? "",
        motivoProcura: c?.motivoProcura ?? [],
        motivoProcuraOutro: c?.motivoProcuraOutro ?? "",
      };
    }),
    redeApoio: p.redeApoio,
    redeApoioOutros: p.redeApoioOutros ?? "",
    // "Grupos de jovens" saiu das opções (#44): some da ficha na próxima gravação.
    gruposParticipa: p.gruposParticipa.filter((g) => g !== "JOVENS"),
    gruposOutros: p.gruposOutros ?? "",
    crasReferencia: p.crasReferencia ?? "",
    recebeBeneficio: tri(p.recebeBeneficio),
    beneficios: p.beneficios,
    beneficiosOutros: p.beneficiosOutros ?? "",
    rendaFamiliarTotal: dinheiro(p.rendaFamiliarTotal),
    moradia: p.moradia ?? "",
    moradiaOutro: p.moradiaOutro ?? "",
    instalacoes: p.instalacoes,
    meioTransporte: p.meioTransporte,
    despesasMensais: dinheiro(p.despesasMensais),
    docCertidaoNascimento: p.docCertidaoNascimento ?? "",
    docIdentidadeFoto: p.docIdentidadeFoto ?? "",
    docCpf: p.docCpf ?? "",
    docCtps: p.docCtps ?? "",
    docTituloEleitor: p.docTituloEleitor ?? "",
    docAlistamentoMilitar: p.docAlistamentoMilitar ?? "",
    docCartaoSus: p.docCartaoSus ?? "",
    lazer: p.lazer ?? "",
    problemaSaude: tri(p.problemaSaude),
    problemaSaudeQual: p.problemaSaudeQual ?? "",
    deficiencia: tri(p.deficiencia),
    deficienciaQual: p.deficienciaQual ?? "",
    ubsReferencia: p.ubsReferencia ?? "",
    consentimentoDadosSensiveis: dadosSensiveisAceito ? "SIM" : "NAO",
  };
}
