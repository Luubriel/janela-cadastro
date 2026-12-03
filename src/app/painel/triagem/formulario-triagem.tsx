"use client";

import { useActionState, useState } from "react";
import { CamposLocalizacao } from "@/components/campos-localizacao";
import type { OrigemInteresse } from "@/generated/prisma/enums";
import { mascaraTelefone } from "@/lib/mascaras";
import { ROTULO_ORIGEM } from "@/lib/rotulos";
import { MAX_MOTIVO, ORIGENS } from "@/lib/triagem";
import { criarTriagem, editarTriagem, type EstadoTriagem } from "./actions";

export type DadosTriagem = {
  id: string;
  nome: string;
  telefone: string;
  cep: string | null;
  cidade: string | null;
  bairro: string | null;
  origem: OrigemInteresse;
  motivo: string | null;
};

/**
 * Formulário de interessado (sem programa, #46); com `triagem` informada, corrige uma triagem
 * pendente (dentro do modal "Corrigir dados").
 */
export function FormularioTriagem({ triagem, aoConcluir }: { triagem?: DadosTriagem; aoConcluir?: () => void }) {
  const editando = Boolean(triagem);

  const acaoComRetorno = async (estado: EstadoTriagem, formData: FormData) => {
    const resultado = await (editando ? editarTriagem : criarTriagem)(estado, formData);
    if (resultado?.sucesso) aoConcluir?.();
    return resultado;
  };
  const [estado, acao, enviando] = useActionState(acaoComRetorno, undefined);

  const v = estado?.valores;
  const inicial = {
    nome: v?.nome ?? triagem?.nome ?? "",
    telefone: v?.telefone ?? triagem?.telefone ?? "",
    cep: v?.cep ?? triagem?.cep ?? "",
    cidade: v?.cidade ?? triagem?.cidade ?? "",
    bairro: v?.bairro ?? triagem?.bairro ?? "",
    origem: v?.origem ?? triagem?.origem ?? "PRESENCIAL",
    motivo: v?.motivo ?? triagem?.motivo ?? "",
  };

  return (
    // key: após sucesso (ou erro com valores) o formulário é remontado com os valores certos.
    <form
      key={estado?.sucesso ?? (v ? JSON.stringify(v) : "form")}
      action={acao}
      className={
        editando
          ? "grid gap-4 sm:grid-cols-2"
          : "grid gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
      }
    >
      {triagem && <input type="hidden" name="id" value={triagem.id} />}

      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome
        <input name="nome" required maxLength={120} defaultValue={inicial.nome} className="campo" />
      </label>

      <CampoTelefone inicial={inicial.telefone} />

      <CamposLocalizacao inicial={inicial} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Como conheceu a ONG
        <select name="origem" required defaultValue={inicial.origem} className="campo">
          {ORIGENS.map((o) => (
            <option key={o} value={o}>
              {ROTULO_ORIGEM[o]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
        O que procura (opcional)
        <textarea name="motivo" rows={2} maxLength={MAX_MOTIVO} defaultValue={inicial.motivo} className="campo" />
      </label>

      <div className="flex flex-col gap-3 sm:col-span-2">
        {estado?.erro && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {estado.erro}
          </p>
        )}
        {estado?.sucesso && !editando && (
          <p role="status" className="rounded-md bg-sucesso-50 px-3 py-2 text-sm text-sucesso-800">
            {estado.sucesso}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={enviando} className="botao-primario">
            {enviando ? "Salvando..." : editando ? "Salvar correção" : "Cadastrar interessado"}
          </button>
          {editando && (
            <button type="button" onClick={aoConcluir} className="botao-secundario">
              Cancelar
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function CampoTelefone({ inicial }: { inicial: string }) {
  const [valor, setValor] = useState(inicial);
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      Telefone (WhatsApp)
      <input
        name="telefone"
        type="tel"
        inputMode="numeric"
        required
        placeholder="(11) 91234-5678"
        value={valor}
        onChange={(e) => setValor(mascaraTelefone(e.target.value))}
        className="campo"
      />
    </label>
  );
}
