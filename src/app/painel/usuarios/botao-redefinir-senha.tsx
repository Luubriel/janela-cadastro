"use client";

import { useActionState } from "react";
import { redefinirSenha } from "./actions";

export function BotaoRedefinirSenha({ id, nome }: { id: string; nome: string }) {
  const [estado, acao, enviando] = useActionState(redefinirSenha, undefined);

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-700 underline hover:text-slate-900">
        Redefinir senha
      </summary>
      <form
        key={estado?.sucesso ?? "form"}
        action={acao}
        className="mt-2 flex w-64 flex-col items-stretch gap-2 text-left"
      >
        <input type="hidden" name="id" value={id} />
        <label className="flex flex-col gap-1 text-xs font-medium">
          Senha temporária para {nome} (mínimo 10 caracteres)
          <input
            name="senha"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            className="campo"
          />
        </label>
        <button type="submit" disabled={enviando} className="botao-primario">
          {enviando ? "Salvando..." : "Redefinir"}
        </button>
        {estado?.erro && (
          <p role="alert" className="text-xs text-red-700">
            {estado.erro}
          </p>
        )}
        {estado?.sucesso && (
          <p role="status" className="text-xs text-emerald-800">
            {estado.sucesso}
          </p>
        )}
      </form>
    </details>
  );
}
