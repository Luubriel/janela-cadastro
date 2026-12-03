"use client";

import { useActionState } from "react";
import { excluirCadastro } from "./excluir-actions";

export function FormExcluir({
  pessoaId,
  nomeCompleto,
  jaAnonimizada,
  criancas = [],
}: {
  pessoaId: string;
  nomeCompleto: string;
  jaAnonimizada: boolean;
  /** Responsável: crianças participantes, que vão junto (os dados delas foram dados por ele). */
  criancas?: string[];
}) {
  const [estado, enviar, pendente] = useActionState(excluirCadastro, undefined);

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <input type="hidden" name="pessoaId" value={pessoaId} />

      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">O que fazer com o cadastro</legend>
        {!jaAnonimizada && (
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="modo" value="ANONIMIZAR" defaultChecked className="mt-1" />
            <span>
              <strong>Anonimizar.</strong> Apaga nome, documentos, contatos, endereço, saúde, família e
              observações técnicas, e revoga os consentimentos. Ficam as inscrições e dados gerais
              (bairro, cidade, ano de nascimento) para os relatórios.
            </span>
          </label>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="modo"
            value="EXCLUIR"
            defaultChecked={jaAnonimizada}
            className="mt-1"
          />
          <span>
            <strong>Excluir definitivamente.</strong> Apaga a pessoa e todos os registros ligados a ela
            (inscrições, família, consentimentos e observações). Não dá para desfazer.
          </span>
        </label>
      </fieldset>

      {criancas.length > 0 && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          As crianças participantes desta família vão junto (mesma ação): {criancas.join(", ")}.
        </p>
      )}

      <label className="flex flex-col gap-1 text-sm font-medium">
        Para confirmar, digite o nome completo: <span className="font-semibold">{nomeCompleto}</span>
        <input
          name="confirmacao"
          autoComplete="off"
          required
          className="campo font-normal"
          placeholder="Nome completo da pessoa"
        />
      </label>

      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={pendente}
          className="botao-perigo text-sm"
        >
          {pendente ? "Processando..." : "Confirmar"}
        </button>
      </div>
    </form>
  );
}
