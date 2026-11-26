"use client";

import { useActionState } from "react";
import type { TipoOpcao } from "@/generated/prisma/enums";
import { alternarOpcao, criarOpcao, renomearOpcao } from "./actions";

export function FormularioNovaOpcao({ tipo }: { tipo: TipoOpcao }) {
  const [estado, acao, enviando] = useActionState(criarOpcao, undefined);
  return (
    // key: depois de adicionar, o formulário é remontado e o campo volta vazio.
    <form key={estado?.sucesso ?? "f"} action={acao} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="tipo" value={tipo} />
      <input name="nome" required aria-label="Novo nome" placeholder="Nome" className="campo !w-auto flex-1" />
      <button type="submit" disabled={enviando} className="botao-primario">
        Adicionar
      </button>
      {estado?.erro && (
        <p role="alert" className="w-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
    </form>
  );
}

export function LinhaOpcao({ id, nome, ativo }: { id: string; nome: string; ativo: boolean }) {
  const [estadoNome, acaoNome, salvando] = useActionState(renomearOpcao, undefined);
  const [estadoAtivo, acaoAtivo, alternando] = useActionState(alternarOpcao, undefined);
  const erro = estadoNome?.erro ?? estadoAtivo?.erro;

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <form action={acaoNome} className="flex flex-1 items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <input
            name="nome"
            defaultValue={nome}
            aria-label={`Nome: ${nome}`}
            className={`campo !w-auto flex-1 ${ativo ? "" : "text-slate-500"}`}
          />
          <button type="submit" disabled={salvando} className="text-sm underline">
            Salvar nome
          </button>
        </form>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ativo ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}
        >
          {ativo ? "Ativo" : "Desativado"}
        </span>
        <form action={acaoAtivo}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={alternando} className="text-sm underline">
            {ativo ? "Desativar" : "Reativar"}
          </button>
        </form>
      </div>
      {erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
    </li>
  );
}
