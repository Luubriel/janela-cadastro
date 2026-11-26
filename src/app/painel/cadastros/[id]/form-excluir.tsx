"use client";

import { useActionState } from "react";
import { excluirCadastro } from "./excluir-actions";

export function FormExcluir({
  pessoaId,
  nomeCompleto,
  jaAnonimizada,
}: {
  pessoaId: string;
  nomeCompleto: string;
  jaAnonimizada: boolean;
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
          className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-60"
        >
          {pendente ? "Processando..." : "Confirmar"}
        </button>
      </div>
    </form>
  );
}
