"use client";

// Abre a caixa de impressão do navegador. Fica num componente (e não em onclick no HTML) por causa da CSP,
// que não permite script inline.
export function BotaoImprimir({ rotulo = "Imprimir" }: { rotulo?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="botao-primario">
      {rotulo}
    </button>
  );
}
