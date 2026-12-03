"use client";

import { useActionState, useState } from "react";
import type { OrigemInteresse, StatusTriagem } from "@/generated/prisma/enums";
import type { ProgramaOpcao } from "@/lib/programas";
import { ROTULO_ORIGEM, ROTULO_STATUS_TRIAGEM } from "@/lib/rotulos";
import { avaliarTriagem, type EstadoTriagem } from "./actions";
import { BotaoConvite } from "./botao-convite";
import { FormularioTriagem } from "./formulario-triagem";

export type ItemTriagem = {
  id: string;
  nome: string;
  telefone: string;
  cep: string | null;
  bairro: string | null;
  programa: ProgramaOpcao;
  origem: OrigemInteresse;
  status: StatusTriagem;
  observacao: string | null;
  criadoEm: string; // já formatado no servidor
  avaliadoEm: string | null;
  avaliadoPor: string | null;
  /** true/false: bairro está/não está na lista de bairros atendidos; null: sem bairro ou lista vazia. */
  bairroNaArea: boolean | null;
  convite: { situacao: "ENVIADO" | "EXPIRADO" | "USADO"; validoAte: string } | null;
};

const ROTULO_CONVITE = {
  ENVIADO: "enviado, válido até",
  EXPIRADO: "expirado em",
  USADO: "usado em",
} as const;

const RESULTADOS = ["APROVADA", "FORA_DA_AREA", "LISTA_ESPERA", "RECUSADA"] as const;

const COR_STATUS: Record<StatusTriagem, string> = {
  PENDENTE: "bg-amber-100 text-amber-800",
  APROVADA: "bg-sucesso-100 text-sucesso-800",
  FORA_DA_AREA: "bg-gray-200 text-gray-700",
  LISTA_ESPERA: "bg-marca-100 text-marca-800",
  RECUSADA: "bg-red-100 text-red-800",
};

export function ItemTriagemLinha({
  item,
  bairros,
  programas,
}: {
  item: ItemTriagem;
  bairros: string[];
  programas: ProgramaOpcao[];
}) {
  const [modo, setModo] = useState<"nenhum" | "editar" | "avaliar">("nenhum");
  const fechar = () => setModo("nenhum");
  const local = [item.bairro, item.cep].filter(Boolean).join(" · ");

  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{item.nome}</p>
          <p className="text-sm text-gray-600">
            {item.telefone}
            {local && ` · ${local}`}
          </p>
          {item.bairroNaArea !== null && (
            <p>
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${item.bairroNaArea ? "bg-sucesso-50 text-sucesso-800" : "bg-amber-50 text-amber-800"}`}
              >
                {item.bairroNaArea ? "Bairro na área atendida" : "Bairro fora da lista"}
              </span>
            </p>
          )}
          <p className="text-sm text-gray-600">
            {item.programa.nome} · origem: {ROTULO_ORIGEM[item.origem]} · cadastrado em{" "}
            {item.criadoEm}
          </p>
          {item.status !== "PENDENTE" && (
            <p className="text-sm text-gray-600">
              Avaliada{item.avaliadoPor && ` por ${item.avaliadoPor}`}
              {item.avaliadoEm && ` em ${item.avaliadoEm}`}
              {item.observacao && <> — {item.observacao}</>}
            </p>
          )}
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COR_STATUS[item.status]}`}>
          {ROTULO_STATUS_TRIAGEM[item.status]}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-sm">
        {item.status === "PENDENTE" && (
          <button type="button" onClick={() => setModo("editar")} className="underline">
            Corrigir dados
          </button>
        )}
        <button type="button" onClick={() => setModo("avaliar")} className="underline">
          {item.status === "PENDENTE" ? "Registrar resultado" : "Reavaliar"}
        </button>
        {item.status === "APROVADA" && item.convite?.situacao !== "USADO" && (
          <BotaoConvite triagemId={item.id} jaTemConvite={item.convite !== null} />
        )}
      </div>
      {item.status === "APROVADA" && (
        <p className="text-sm text-gray-600">
          Convite:{" "}
          {item.convite
            ? `${ROTULO_CONVITE[item.convite.situacao]} ${item.convite.validoAte}`
            : "nenhum"}
        </p>
      )}

      {modo === "editar" && <FormularioTriagem triagem={item} aoConcluir={fechar} bairros={bairros} programas={programas} />}
      {modo === "avaliar" && <FormularioResultado item={item} aoConcluir={fechar} />}
    </li>
  );
}

function FormularioResultado({ item, aoConcluir }: { item: ItemTriagem; aoConcluir: () => void }) {
  const acaoComRetorno = async (estado: EstadoTriagem, formData: FormData) => {
    const resultado = await avaliarTriagem(estado, formData);
    if (resultado?.sucesso) aoConcluir();
    return resultado;
  };
  const [estado, acao, enviando] = useActionState(acaoComRetorno, undefined);

  return (
    <form
      action={acao}
      className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3"
    >
      <input type="hidden" name="id" value={item.id} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Resultado
        <select
          name="status"
          required
          defaultValue={item.status === "PENDENTE" ? "" : item.status}
          className="campo"
        >
          <option value="" disabled>
            Selecione...
          </option>
          {RESULTADOS.map((s) => (
            <option key={s} value={s}>
              {ROTULO_STATUS_TRIAGEM[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Observação (opcional)
        <textarea
          name="observacao"
          rows={2}
          maxLength={1000}
          defaultValue={item.observacao ?? ""}
          className="campo"
        />
      </label>
      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={enviando} className="botao-primario">
          {enviando ? "Salvando..." : "Salvar resultado"}
        </button>
        <button type="button" onClick={aoConcluir} className="text-sm text-gray-600 underline">
          Cancelar
        </button>
      </div>
    </form>
  );
}
