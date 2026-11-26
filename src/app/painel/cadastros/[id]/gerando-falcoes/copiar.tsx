"use client";

import { useState } from "react";
import type { CampoGF } from "@/lib/gerando-falcoes";

const BOTAO = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium disabled:opacity-50";

function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  async function copiar(chave: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setErro(false);
      setCopiado(chave);
      setTimeout(() => setCopiado((c) => (c === chave ? null : c)), 1500);
    } catch {
      setErro(true);
    }
  }
  return { copiado, erro, copiar };
}

export function ListaCopiar({ campos }: { campos: CampoGF[] }) {
  const { copiado, erro, copiar } = useCopiar();
  const tudo = campos.map((c) => `${c.rotulo}: ${c.valor || "—"}`).join("\n");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <button type="button" onClick={() => copiar("tudo", tudo)} className="botao-primario">
          {copiado === "tudo" ? "Copiado!" : "Copiar tudo"}
        </button>
      </div>
      {erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          Não foi possível copiar automaticamente. Selecione o texto e copie com Ctrl+C.
        </p>
      )}
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {campos.map((c) => (
          <li key={c.rotulo} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{c.rotulo}</p>
              <p className="break-words text-sm">{c.valor || "—"}</p>
            </div>
            <button
              type="button"
              disabled={!c.valor}
              onClick={() => copiar(c.rotulo, c.valor)}
              className={BOTAO}
              aria-label={`Copiar ${c.rotulo}`}
            >
              {copiado === c.rotulo ? "Copiado!" : "Copiar"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
