"use client";

import { useActionState } from "react";
import { entrar } from "./actions";

export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState(entrar, undefined);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Usuário
        <input
          name="usuario"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          maxLength={254}
          placeholder="ex.: elisangela.silva"
          defaultValue={estado?.usuario}
          aria-describedby="dica-usuario"
          className="campo"
        />
        <span id="dica-usuario" className="text-xs font-normal text-gray-600">
          Use o nome de usuário que o administrador passou. Por enquanto, quem tem e-mail cadastrado
          também pode entrar com ele.
        </span>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Senha
        <input
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          className="campo"
        />
      </label>

      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}

      <button type="submit" disabled={enviando} className="botao-primario">
        {enviando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
