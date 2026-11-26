"use client";

import { useActionState } from "react";
import { Papel } from "@/generated/prisma/enums";
import { ROTULO_PAPEL } from "@/lib/rotulos";
import { criarUsuario } from "./actions";

export function FormularioNovoUsuario() {
  const [estado, acao, enviando] = useActionState(criarUsuario, undefined);

  return (
    // key: após sucesso o formulário é remontado e os campos (inclusive a senha) são limpos.
    <form
      key={estado?.sucesso ?? "form"}
      action={acao}
      className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2"
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome
        <input name="nome" required defaultValue={estado?.valores?.nome} className="campo" />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        E-mail
        <input
          name="email"
          type="email"
          autoComplete="off"
          required
          defaultValue={estado?.valores?.email}
          className="campo"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Papel
        <select
          name="papel"
          required
          defaultValue={estado?.valores?.papel || "EQUIPE"}
          className="campo"
        >
          {Object.values(Papel).map((p) => (
            <option key={p} value={p}>
              {ROTULO_PAPEL[p]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Senha inicial (mínimo 10 caracteres)
        <input
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          className="campo"
        />
      </label>

      <div className="flex flex-col gap-3 sm:col-span-2">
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
        <div>
          <button type="submit" disabled={enviando} className="botao-primario">
            {enviando ? "Criando..." : "Criar usuário"}
          </button>
        </div>
      </div>
    </form>
  );
}
