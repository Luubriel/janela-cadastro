"use client";

import { useActionState } from "react";
import { trocarSenha } from "./actions";

export function FormularioSenha() {
  const [estado, acao, enviando] = useActionState(trocarSenha, undefined);

  return (
    <form
      key={estado?.sucesso ?? "form"}
      action={acao}
      className="flex max-w-sm flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Senha atual
        <input
          name="senhaAtual"
          type="password"
          autoComplete="current-password"
          required
          className="campo"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nova senha (mínimo 10 caracteres)
        <input
          name="novaSenha"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          className="campo"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Confirmar nova senha
        <input
          name="confirmacao"
          type="password"
          autoComplete="new-password"
          required
          className="campo"
        />
      </label>

      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {estado?.sucesso && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {estado.sucesso}
        </p>
      )}

      <button type="submit" disabled={enviando} className="botao-primario">
        {enviando ? "Salvando..." : "Trocar senha"}
      </button>
    </form>
  );
}
