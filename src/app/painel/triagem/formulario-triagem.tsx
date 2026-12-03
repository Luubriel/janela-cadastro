"use client";

import { useActionState, useId, useState } from "react";
import { OrigemInteresse } from "@/generated/prisma/enums";
import { mascaraCep, mascaraTelefone } from "@/lib/mascaras";
import type { ProgramaOpcao } from "@/lib/programas";
import { ROTULO_ORIGEM } from "@/lib/rotulos";
import { criarTriagem, editarTriagem, type EstadoTriagem } from "./actions";

export type DadosTriagem = {
  id: string;
  nome: string;
  telefone: string;
  cep: string | null;
  bairro: string | null;
  programa: ProgramaOpcao;
  origem: OrigemInteresse;
};

/** Formulário de nova triagem; com `triagem` informada, edita uma triagem pendente. */
export function FormularioTriagem({
  triagem,
  aoConcluir,
  bairros = [],
  programas,
}: {
  triagem?: DadosTriagem;
  /** Programas ativos. Na correção, o programa atual também aparece, mesmo se tiver sido desativado. */
  programas: ProgramaOpcao[];
  aoConcluir?: () => void;
  /** Bairros ativos da área de atendimento, sugeridos no campo bairro. */
  bairros?: string[];
}) {
  const listaId = useId();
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
    bairro: v?.bairro ?? triagem?.bairro ?? "",
    programa: v?.programa ?? triagem?.programa.id ?? "",
    origem: v?.origem ?? triagem?.origem ?? "PRESENCIAL",
  };

  const opcoes =
    triagem && !programas.some((p) => p.id === triagem.programa.id) ? [...programas, triagem.programa] : programas;

  return (
    // key: após sucesso o formulário é remontado e os campos são limpos.
    <form
      key={estado?.sucesso ?? "form"}
      action={acao}
      className="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
    >
      {triagem && <input type="hidden" name="id" value={triagem.id} />}

      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome
        <input name="nome" required defaultValue={inicial.nome} className="campo" />
      </label>

      <CampoMascarado
        rotulo="Telefone"
        name="telefone"
        tipo="tel"
        placeholder="(11) 91234-5678"
        mascara={mascaraTelefone}
        inicial={inicial.telefone}
        obrigatorio
      />

      <CampoMascarado
        rotulo="CEP (opcional)"
        name="cep"
        placeholder="00000-000"
        mascara={mascaraCep}
        inicial={inicial.cep}
      />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Bairro (opcional)
        <input name="bairro" list={listaId} defaultValue={inicial.bairro} className="campo" />
        {bairros.length > 0 && (
          <datalist id={listaId}>
            {bairros.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        )}
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Programa
        <select name="programa" required defaultValue={inicial.programa} className="campo">
          <option value="" disabled>
            Selecione...
          </option>
          {opcoes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Origem
        <select name="origem" required defaultValue={inicial.origem} className="campo">
          {Object.values(OrigemInteresse).map((o) => (
            <option key={o} value={o}>
              {ROTULO_ORIGEM[o]}
            </option>
          ))}
        </select>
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
        <div className="flex gap-3">
          <button type="submit" disabled={enviando} className="botao-primario">
            {enviando ? "Salvando..." : editando ? "Salvar correção" : "Cadastrar interessado"}
          </button>
          {editando && (
            <button type="button" onClick={aoConcluir} className="text-sm text-gray-600 underline">
              Cancelar
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function CampoMascarado({
  rotulo,
  name,
  tipo = "text",
  placeholder,
  mascara,
  inicial,
  obrigatorio,
}: {
  rotulo: string;
  name: string;
  tipo?: string;
  placeholder: string;
  mascara: (valor: string) => string;
  inicial: string;
  obrigatorio?: boolean;
}) {
  const [valor, setValor] = useState(inicial);
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {rotulo}
      <input
        name={name}
        type={tipo}
        inputMode="numeric"
        required={obrigatorio}
        placeholder={placeholder}
        value={valor}
        onChange={(e) => setValor(mascara(e.target.value))}
        className="campo"
      />
    </label>
  );
}
