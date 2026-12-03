"use client";

import { useEffect, useId, useRef } from "react";

/**
 * Janela modal acessível com o <dialog> nativo (#46): `showModal()` deixa o resto da página inerte
 * (o foco fica preso na janela), Esc fecha, o título dá nome à janela e, ao fechar, o foco volta para
 * o botão que a abriu. Monte o componente só enquanto a janela estiver aberta.
 */
export function Modal({
  titulo,
  aoFechar,
  children,
}: {
  titulo: string;
  aoFechar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Quem abriu a janela, guardado só na primeira execução (no modo estrito do React o efeito roda duas
  // vezes, e na segunda o foco já está dentro da janela).
  const origem = useRef<HTMLElement | null>(null);
  const tituloId = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (!origem.current && document.activeElement instanceof HTMLElement) origem.current = document.activeElement;
    if (!dialogo.open) {
      dialogo.showModal();
      // Começa no primeiro campo do formulário (se houver), e não no botão de fechar.
      dialogo.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus();
    }
    const voltar = origem.current;
    return () => voltar?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      // Esc dispara "cancel": quem fecha é o estado do React (desmonta o componente).
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      // Clique fora da caixa (no fundo escurecido) também fecha.
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-gray-900 shadow-xl backdrop:bg-black/50"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={tituloId} className="text-lg font-semibold">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="-mt-1 -mr-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-2xl leading-none text-gray-600 hover:bg-gray-100"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
