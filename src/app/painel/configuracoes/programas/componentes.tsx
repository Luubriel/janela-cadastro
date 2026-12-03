"use client";

import { useActionState } from "react";
import { alternarPrograma, criarPrograma, renomearPrograma } from "./actions";

export function FormularioNovoPrograma() {
  const [estado, acao, enviando] = useActionState(criarPrograma, undefined);
  return (
    // key: depois de criar, o formulário é remontado e o campo volta vazio.
    <form key={estado?.sucesso ?? "f"} action={acao} className="flex flex-wrap items-start gap-2">
      <input
        name="nome"
        required
        minLength={2}
        maxLength={80}
        aria-label="Nome do novo programa"
        placeholder="Nome do programa"
        className="campo !w-auto flex-1"
      />
      <button type="submit" disabled={enviando} className="botao-primario">
        {enviando ? "Criando..." : "Criar programa"}
      </button>
      {estado?.erro && (
        <p role="alert" className="w-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {estado?.sucesso && (
        <p role="status" className="w-full text-sm text-sucesso-800">
          {estado.sucesso}
        </p>
      )}
    </form>
  );
}

export function LinhaPrograma({
  id,
  nome,
  ativo,
  inscricoes,
  regra,
}: {
  id: string;
  nome: string;
  ativo: boolean;
  /** Total de inscrições (todos os anos), para o Admin ver o histórico. */
  inscricoes: number;
  /** Comportamento interno fixo (SCFV, Decolagem); null nos programas comuns. */
  regra: string | null;
}) {
  const [estadoNome, acaoNome, salvando] = useActionState(renomearPrograma, undefined);
  const [estadoAtivo, acaoAtivo, alternando] = useActionState(alternarPrograma, undefined);
  const erro = estadoNome?.erro ?? estadoAtivo?.erro;
  const sucesso = estadoNome?.sucesso ?? estadoAtivo?.sucesso;

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <form action={acaoNome} className="flex min-w-60 flex-1 items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <input
            name="nome"
            defaultValue={nome}
            required
            minLength={2}
            maxLength={80}
            aria-label={`Nome do programa ${nome}`}
            className={`campo !w-auto flex-1 ${ativo ? "" : "text-gray-500"}`}
          />
          <button type="submit" disabled={salvando} className="text-sm underline">
            Salvar nome
          </button>
        </form>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ativo ? "bg-sucesso-100 text-sucesso-800" : "bg-gray-200 text-gray-700"}`}
        >
          {ativo ? "Ativo" : "Desativado"}
        </span>
        <form
          action={acaoAtivo}
          onSubmit={(e) => {
            // Programas com comportamento interno: confirmação antes de desativar (o servidor também exige).
            if (ativo && regra && !window.confirm(`Desativar o ${nome}? ${regra} Ele deixa de aparecer na triagem e no cadastro.`)) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="id" value={id} />
          {ativo && regra && <input type="hidden" name="confirmado" value="1" />}
          <button type="submit" disabled={alternando} className="text-sm underline">
            {ativo ? "Desativar" : "Reativar"}
          </button>
        </form>
      </div>
      <p className="text-sm text-gray-600">
        {inscricoes} {inscricoes === 1 ? "inscrição" : "inscrições"} no histórico
        {regra ? ` · ${regra}` : ""}
      </p>
      {erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}
      {!erro && sucesso && (
        <p role="status" className="text-sm text-sucesso-800">
          {sucesso}
        </p>
      )}
    </li>
  );
}
