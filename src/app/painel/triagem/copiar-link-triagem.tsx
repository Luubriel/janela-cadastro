"use client";

import { useState } from "react";

/** "Copiar link da triagem": endereço do formulário público, para o WhatsApp e o site da ONG (#46). */
export function CopiarLinkTriagem() {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || window.location.origin;
    const link = `${base}/triagem`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      window.prompt("Copie o link:", link);
    }
  }

  return (
    <button type="button" onClick={copiar} className="botao-secundario">
      <span aria-live="polite">{copiado ? "Link copiado!" : "Copiar link da triagem"}</span>
    </button>
  );
}
