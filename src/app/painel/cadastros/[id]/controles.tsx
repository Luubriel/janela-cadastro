"use client";

import { useActionState } from "react";
import { CampoData } from "@/components/campo-data";
import type { Turno } from "@/generated/prisma/enums";
import type { ProgramaOpcao } from "@/lib/programas";
import { ROTULO_TURNO } from "@/lib/rotulos";
import { DADOS_SENSIVEIS } from "@/lib/termos";
import type { EstadoAcao } from "./actions";

type Acao = (estado: EstadoAcao, formData: FormData) => Promise<EstadoAcao>;

const BOTAO_SECUNDARIO = "rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-60";
const BOTAO_PERIGO = "rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-60";

/** Formulário genérico: roda uma Server Action e mostra o erro ou a confirmação. */
export function FormAcao({
  acao,
  rotulo,
  tipo = "secundario",
  confirmar,
  className = "",
  children,
}: {
  acao: Acao;
  rotulo: string;
  tipo?: "primario" | "secundario" | "perigo";
  /** Pergunta de confirmação antes de enviar (ações difíceis de desfazer). */
  confirmar?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [estado, enviar, pendente] = useActionState(acao, undefined);
  const classe = tipo === "primario" ? "botao-primario" : tipo === "perigo" ? BOTAO_PERIGO : BOTAO_SECUNDARIO;
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
      className={`flex flex-wrap items-end gap-2 ${className}`}
    >
      {children}
      <button type="submit" disabled={pendente} className={classe}>
        {pendente ? "Salvando..." : rotulo}
      </button>
      {estado?.erro && (
        <p role="alert" className="basis-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {estado?.sucesso && (
        <p role="status" className="basis-full text-sm text-sucesso-800">
          {estado.sucesso}
        </p>
      )}
    </form>
  );
}

function SeletorTurno({ valor, excluir }: { valor?: string; excluir?: Turno | null }) {
  const turnos = (Object.keys(ROTULO_TURNO) as Turno[]).filter((t) => t !== excluir);
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      Turno
      <select name="turno" defaultValue={valor ?? ""} className="campo font-normal" required>
        <option value="" disabled>
          Escolha...
        </option>
        {turnos.map((t) => (
          <option key={t} value={t}>
            {ROTULO_TURNO[t]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FormAtivar({
  inscricaoId,
  turno,
  reativar,
  acao,
  rotulo,
  dicaTurno,
  turnoSugerido,
}: {
  inscricaoId: string;
  /** SCFV: a aprovação pede o turno (ver `programa-scfv.ts`). */
  turno: boolean;
  reativar: boolean;
  acao: Acao;
  rotulo: string;
  /** Dica (só orientação) a partir do período escolar da criança. */
  dicaTurno?: string | null;
  /** Turno desejado pela família (vem pré-selecionado; a equipe confirma). */
  turnoSugerido?: Turno | null;
}) {
  return (
    <FormAcao acao={acao} rotulo={rotulo} tipo="primario">
      <input type="hidden" name="inscricaoId" value={inscricaoId} />
      {reativar && <input type="hidden" name="reativar" value="1" />}
      {turno && <SeletorTurno valor={turnoSugerido ?? undefined} />}
      {turno && dicaTurno && (
        <p className="basis-full text-sm text-marca-800">Dica: {dicaTurno}</p>
      )}
    </FormAcao>
  );
}

export function FormTrocarTurno({
  inscricaoId,
  turnoAtual,
  acao,
}: {
  inscricaoId: string;
  turnoAtual: Turno | null;
  acao: Acao;
}) {
  return (
    <FormAcao acao={acao} rotulo="Trocar turno">
      <input type="hidden" name="inscricaoId" value={inscricaoId} />
      <SeletorTurno excluir={turnoAtual} />
    </FormAcao>
  );
}

export function FormGerandoFalcoes({
  inscricaoId,
  dataAtual,
  hoje,
  acao,
}: {
  inscricaoId: string;
  /** yyyy-mm-dd quando já foi lançada. */
  dataAtual: string | null;
  hoje: string;
  acao: Acao;
}) {
  if (dataAtual) {
    return (
      <FormAcao acao={acao} rotulo="Desmarcar" confirmar="Remover a marcação de lançamento na Gerando Falcões?">
        <input type="hidden" name="inscricaoId" value={inscricaoId} />
        <input type="hidden" name="desmarcar" value="1" />
      </FormAcao>
    );
  }
  return (
    <FormAcao acao={acao} rotulo="Marcar como lançada">
      <input type="hidden" name="inscricaoId" value={inscricaoId} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Data do lançamento
        <CampoData name="data" defaultValue={hoje} botaoHoje className="campo font-normal" />
      </label>
    </FormAcao>
  );
}

export function FormNovaInscricao({
  pessoaId,
  anos,
  programas,
  acao,
}: {
  pessoaId: string;
  anos: number[];
  /** Só programas ativos. */
  programas: ProgramaOpcao[];
  acao: Acao;
}) {
  return (
    <FormAcao acao={acao} rotulo="Criar inscrição" tipo="primario">
      <input type="hidden" name="pessoaId" value={pessoaId} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Programa
        <select name="programa" defaultValue="" required className="campo font-normal">
          <option value="" disabled>
            Escolha...
          </option>
          {programas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Ano
        <select name="ano" defaultValue={anos[0]} className="campo font-normal">
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
    </FormAcao>
  );
}

/** "Inscrever no SCFV" de uma criança, na ficha do responsável (o servidor confere os dados da criança). */
export function FormInscreverScfv({
  criancaId,
  programaId,
  anos,
  acao,
}: {
  criancaId: string;
  programaId: string;
  anos: number[];
  acao: Acao;
}) {
  return (
    <FormAcao acao={acao} rotulo="Inscrever no SCFV" tipo="primario">
      <input type="hidden" name="pessoaId" value={criancaId} />
      <input type="hidden" name="programa" value={programaId} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Ano
        <select name="ano" defaultValue={anos[0]} className="campo font-normal">
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
    </FormAcao>
  );
}

/** Novo consentimento de dados sensíveis: mostra o texto do termo e pede o nome de quem aceita. */
export function FormConcederSensiveis({ pessoaId, acao }: { pessoaId: string; acao: Acao }) {
  return (
    <FormAcao acao={acao} rotulo="Registrar consentimento" tipo="primario" className="flex-col items-stretch">
      <input type="hidden" name="pessoaId" value={pessoaId} />
      <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">{DADOS_SENSIVEIS.texto}</p>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome de quem está aceitando
        <input name="nomeResponsavel" required minLength={2} maxLength={120} className="campo font-normal" />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirmou" value="1" required className="mt-1" />
        {DADOS_SENSIVEIS.aceite}
      </label>
    </FormAcao>
  );
}
