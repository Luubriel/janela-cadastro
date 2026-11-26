"use client";

import { useActionState } from "react";
import { alterarAtivo } from "./actions";

export function BotaoAtivo({
  id,
  ativo,
  desabilitado,
}: {
  id: string;
  ativo: boolean;
  desabilitado?: boolean;
}) {
  const [estado, acao, enviando] = useActionState(alterarAtivo, undefined);

  return (
    <form action={acao} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="ativar" value={String(!ativo)} />
      <button
        type="submit"
        disabled={enviando || desabilitado}
        title={desabilitado ? "Você não pode desativar o próprio usuário" : undefined}
        className="text-sm text-slate-700 underline hover:text-slate-900 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
      >
        {ativo ? "Desativar" : "Reativar"}
      </button>
      {estado?.erro && (
        <p role="alert" className="text-xs text-red-700">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
