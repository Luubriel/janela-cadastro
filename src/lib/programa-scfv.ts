// Exceção fixa do SCFV (Serviço de Convivência e Fortalecimento de Vínculos). Os programas são abertos
// (o Admin cria quantos quiser, só com nome e ativo) e não têm regras por programa; o SCFV é a única
// exceção, porque a unidade começou com ele (decisão da ONG, 27/11 e 03/12/2026, issue #45).
//
// Tudo o que for regra do SCFV fica neste módulo. Hoje:
//   * quem se inscreve no SCFV é uma CRIANÇA participante (Pessoa com `responsavelId`, criada a partir da
//     composição familiar do responsável) com os dados completos; sem isso a inscrição é bloqueada (#44).
//     O NIS não entra na regra: é semi-obrigatório e fica como pendência (#48);
//   * turno na ONG (manhã ou tarde), escolhido ao inscrever (a família informa o turno desejado);
//   * aviso (só aviso, não bloqueia) se a idade da criança estiver fora de 6 anos a 11 anos e 11 meses;
//   * motivo da procura: situações prioritárias do SCFV (lista PROVISÓRIA, abaixo).
//
// O SCFV é identificado pelo `codigo` (o nome pode ser trocado pelo Admin). Sem `server-only`: o
// formulário (cliente) e o servidor usam as mesmas funções.
import { hojeSaoPaulo, idadeNaData } from "@/lib/faixa-etaria";

export const CODIGO_SCFV = "SCFV";

/** Aceita qualquer objeto com `codigo` (programa do banco, opção de formulário etc.). */
export function ehScfv(programa: { codigo: string | null } | null | undefined): boolean {
  return programa?.codigo === CODIGO_SCFV;
}

/** O SCFV usa turno na ONG (manhã ou tarde); os demais programas não. */
export const usaTurno = ehScfv;

export const IDADE_MINIMA_SCFV = 6;
export const IDADE_MAXIMA_SCFV = 11; // até 11 anos e 11 meses = ainda 11 anos completos
export const TEXTO_FAIXA_SCFV = "6 anos a 11 anos e 11 meses";

/** True se a idade na data de referência está fora da faixa do SCFV. Data inválida: false (outra validação cuida). */
export function foraDaFaixaScfv(nascimento: string, referencia: string = hojeSaoPaulo()): boolean {
  const idade = idadeNaData(nascimento, referencia);
  if (idade === null) return false;
  return idade < IDADE_MINIMA_SCFV || idade > IDADE_MAXIMA_SCFV;
}

export function mensagemForaDaFaixaScfv(idade: number | null): string {
  return `Idade fora da faixa do SCFV (${TEXTO_FAIXA_SCFV})${idade !== null ? `: ${idade} ${idade === 1 ? "ano" : "anos"}` : ""}.`;
}

// ---------------------------------------------------------------------
// Motivo da procura (situações prioritárias)
// ---------------------------------------------------------------------

/**
 * Situações prioritárias para inclusão no SCFV. VERSÃO PROVISÓRIA, a confirmar com a lista da ONG
 * (que ainda vai enviar a dela): baseada na Resolução CNAS nº 1/2013, art. 3º. Para trocar, edite só
 * esta lista (o código fica gravado na ficha; não remova um código que já tenha sido usado, troque
 * só o rótulo). "OUTROS" abre o texto livre.
 * Dado MUITO sensível de criança: aparece só na ficha (equipe logada, acesso registrado no log) e
 * nunca no CSV geral.
 */
export const MOTIVOS_PROCURA_SCFV: Record<string, string> = {
  ISOLAMENTO: "Situação de isolamento",
  TRABALHO_INFANTIL: "Trabalho infantil",
  VIOLENCIA_NEGLIGENCIA: "Vivência de violência e/ou negligência",
  FORA_DA_ESCOLA: "Fora da escola ou com defasagem escolar superior a 2 anos",
  ACOLHIMENTO: "Em situação de acolhimento",
  MSE_MEIO_ABERTO: "Em cumprimento de medida socioeducativa em meio aberto",
  EGRESSO_MSE: "Egresso(a) de medida socioeducativa",
  ABUSO_EXPLORACAO_SEXUAL: "Situação de abuso e/ou exploração sexual",
  MEDIDA_PROTECAO_ECA: "Com medida de proteção do ECA",
  SITUACAO_DE_RUA: "Em situação de rua",
  DEFICIENCIA: "Vulnerabilidade relacionada a deficiência",
  OUTROS: "Outro motivo",
};

/** Rótulos dos motivos gravados, com o texto livre de "Outro motivo". */
export function rotulosMotivoProcura(codigos: string[], outro: string | null | undefined): string[] {
  return codigos.map((c) => (c === "OUTROS" && outro ? `Outro: ${outro}` : (MOTIVOS_PROCURA_SCFV[c] ?? c)));
}

// ---------------------------------------------------------------------
// Criança participante: dados obrigatórios para o SCFV
// ---------------------------------------------------------------------

/** O que a regra precisa de uma criança (valores do banco). */
export type CriancaScfv = {
  responsavelId: string | null;
  escola: string | null;
  serie: string | null;
  periodoEscolar: string | null;
  turnoDesejado: string | null;
  motivoProcura: string[];
  motivoProcuraOutro: string | null;
};

/** Campos que faltam para a criança poder ser inscrita no SCFV (vazio = pode). */
export function pendenciasCriancaScfv(c: CriancaScfv): string[] {
  const faltam: string[] = [];
  if (!c.escola) faltam.push("escola");
  if (!c.serie) faltam.push("série/ano");
  if (!c.periodoEscolar) faltam.push("turno/horário da escola");
  if (!c.turnoDesejado) faltam.push("turno desejado na ONG");
  if (c.motivoProcura.length === 0 || (c.motivoProcura.includes("OUTROS") && !c.motivoProcuraOutro)) {
    faltam.push("motivo da procura");
  }
  return faltam;
}

/** Mensagem de bloqueio da inscrição no SCFV, ou null se a pessoa pode ser inscrita. */
export function bloqueioInscricaoScfv(pessoa: CriancaScfv, criancasDoResponsavel: number): string | null {
  if (!pessoa.responsavelId) {
    return criancasDoResponsavel > 0
      ? "No SCFV quem se inscreve é a criança: use \"Inscrever no SCFV\" na lista de crianças desta ficha."
      : "Para inscrever no SCFV, edite a ficha e marque, na composição familiar, a criança que vai participar das atividades (com escola, série, turno e motivo da procura).";
  }
  const faltam = pendenciasCriancaScfv(pessoa);
  return faltam.length > 0
    ? `Faltam dados da criança para o SCFV: ${faltam.join(", ")}. Complete na ficha do responsável (Editar ficha, etapa Composição familiar).`
    : null;
}
