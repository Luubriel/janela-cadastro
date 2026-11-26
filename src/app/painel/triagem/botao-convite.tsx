"use client";

import { useActionState, useState } from "react";
import { gerarConvite } from "./convite-actions";

export function BotaoConvite({ triagemId, jaTemConvite }: { triagemId: string; jaTemConvite: boolean }) {
  const [estado, acao, enviando] = useActionState(gerarConvite, undefined);
  const [copiado, setCopiado] = useState(false);

  async function copiar(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.prompt("Copie o link:", link);
    }
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <form action={acao}>
        <input type="hidden" name="triagemId" value={triagemId} />
        <button type="submit" disabled={enviando} className="underline disabled:opacity-60">
          {enviando ? "Gerando..." : jaTemConvite ? "Gerar novo convite" : "Gerar convite"}
        </button>
      </form>

      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-red-700">
          {estado.erro}
        </p>
      )}

      {estado?.link && (
        <div className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="font-medium text-emerald-900">
            Convite gerado (válido até {estado.validoAte}). Este link aparece só agora: copie ou
            envie antes de sair desta tela.
          </p>
          <input
            readOnly
            value={estado.link}
            aria-label="Link do convite"
            onFocus={(e) => e.currentTarget.select()}
            className="campo w-full text-sm"
          />
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => copiar(estado.link!)} className="botao-primario">
              {copiado ? "Link copiado!" : "Copiar link"}
            </button>
            <a
              href={estado.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-emerald-700 px-4 py-2 font-medium text-emerald-800 hover:bg-emerald-100"
            >
              Abrir no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
