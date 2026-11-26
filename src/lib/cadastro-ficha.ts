// Converte a ficha gravada no banco nos valores (strings) que o formulário trabalha.

import type { Prisma } from "@/generated/prisma/client";
import type { Programa } from "@/generated/prisma/enums";
import { DADOS_INICIAIS, type DadosCadastro, type TriEstado } from "@/lib/cadastro";

export type PessoaComMembros = Prisma.PessoaGetPayload<{ include: { membrosFamilia: true } }>;

const tri = (v: boolean | null): TriEstado => (v === null ? "" : v ? "SIM" : "NAO");
const data = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const dinheiro = (v: { toFixed: (n: number) => string } | null) => (v === null ? "" : v.toFixed(2).replace(".", ","));

export function pessoaParaDados(
  p: PessoaComMembros,
  programa: Programa,
  dadosSensiveisAceito: boolean,
): DadosCadastro {
  return {
    ...DADOS_INICIAIS,
    programa,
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
    cidadeNascimento: p.cidadeNascimento ?? "",
    identidadeGenero: p.identidadeGenero ?? "",
    etnia: p.etnia ?? "",
    trabalha: tri(p.trabalha),
    ocupacao: p.ocupacao ?? "",
    escola: p.escola ?? "",
    serie: p.serie ?? "",
    membros: p.membrosFamilia.map((m) => ({
      nome: m.nome,
      parentesco: m.parentesco,
      dataNascimento: data(m.dataNascimento),
      trabalha: tri(m.trabalha),
      renda: dinheiro(m.renda),
    })),
    vinculosFamiliares: p.vinculosFamiliares ?? "",
    redeApoio: p.redeApoio,
    redeApoioOutros: p.redeApoioOutros ?? "",
    crasReferencia: p.crasReferencia ?? "",
    recebeBeneficio: tri(p.recebeBeneficio),
    beneficios: p.beneficios,
    beneficiosOutros: p.beneficiosOutros ?? "",
    rendaFamiliarTotal: dinheiro(p.rendaFamiliarTotal),
    moradia: p.moradia ?? "",
    moradiaOutro: p.moradiaOutro ?? "",
    instalacoes: p.instalacoes,
    meioTransporte: p.meioTransporte,
    gastoTransporte: dinheiro(p.gastoTransporte),
    despesasMensais: dinheiro(p.despesasMensais),
    docCertidaoNascimento: p.docCertidaoNascimento ?? "",
    docIdentidadeFoto: p.docIdentidadeFoto ?? "",
    docCpf: p.docCpf ?? "",
    docCtps: p.docCtps ?? "",
    docTituloEleitor: p.docTituloEleitor ?? "",
    docAlistamentoMilitar: p.docAlistamentoMilitar ?? "",
    docCartaoSus: p.docCartaoSus ?? "",
    lazer: p.lazer ?? "",
    gruposParticipa: p.gruposParticipa,
    gruposOutros: p.gruposOutros ?? "",
    problemaSaude: tri(p.problemaSaude),
    problemaSaudeQual: p.problemaSaudeQual ?? "",
    deficiencia: tri(p.deficiencia),
    deficienciaQual: p.deficienciaQual ?? "",
    ubsReferencia: p.ubsReferencia ?? "",
    consentimentoDadosSensiveis: dadosSensiveisAceito ? "SIM" : "NAO",
  };
}
