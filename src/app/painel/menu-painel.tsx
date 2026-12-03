"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Item = { href: string; rotulo: string };

const LINK = "inline-flex min-h-11 items-center rounded-md px-2.5 text-sm text-gray-700 hover:bg-marca-50 hover:text-marca-800";
const LINK_ATUAL = "bg-marca-50 font-semibold text-marca-800";

/** O link está na página atual (ou numa página dentro dele; "/painel" só vale para a própria página inicial). */
function ativo(href: string, pathname: string) {
  return href === "/painel" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** Fecha com Esc e com clique fora; devolve o foco ao botão quando fecha pelo teclado. */
function useFechar(aberto: boolean, fechar: () => void, raiz: React.RefObject<HTMLElement | null>, botao: React.RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        fechar();
        botao.current?.focus();
      }
    };
    const aoClicar = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) fechar();
    };
    document.addEventListener("keydown", aoTeclar);
    document.addEventListener("mousedown", aoClicar);
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.removeEventListener("mousedown", aoClicar);
    };
  }, [aberto, fechar, raiz, botao]);
}

/** Links do painel: numa linha a partir de 768px; abaixo disso ficam atrás do botão "Menu". */
export function NavPainel({ itens }: { itens: Item[] }) {
  const pathname = usePathname();
  // Guarda em qual página o menu foi aberto: ao navegar, `aberto` volta a ser falso sem precisar de efeito.
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = () => setAbertoEm(null);
  useFechar(aberto, fechar, raiz, botao);

  return (
    <>
      <nav aria-label="Principal" className="hidden gap-0.5 md:flex">
        {itens.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo(item.href, pathname) ? "page" : undefined}
            className={`${LINK} ${ativo(item.href, pathname) ? LINK_ATUAL : ""}`}
          >
            {item.rotulo}
          </Link>
        ))}
      </nav>

      <div ref={raiz} className="md:hidden">
        <button
          ref={botao}
          type="button"
          aria-expanded={aberto}
          aria-controls="menu-painel-celular"
          onClick={() => setAbertoEm(aberto ? null : pathname)}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-marca-50"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 5h14M3 10h14M3 15h14" />
          </svg>
          Menu
        </button>
        {aberto && (
          <nav
            id="menu-painel-celular"
            aria-label="Principal"
            className="absolute inset-x-0 top-full z-40 flex flex-col border-b border-gray-200 bg-white px-4 py-2 shadow-md"
          >
            {itens.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo(item.href, pathname) ? "page" : undefined}
                className={`${LINK} ${ativo(item.href, pathname) ? LINK_ATUAL : ""}`}
              >
                {item.rotulo}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}

function nomeCurto(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1]}` : partes[0];
}

/** Nome do usuário (primeiro e último) com um painel: nível de acesso, nome de usuário, "Minha conta" e "Sair". */
export function MenuUsuario({
  nome,
  usuario,
  papel,
  acaoSair,
}: {
  nome: string;
  usuario: string;
  papel: string;
  acaoSair: () => void | Promise<void>;
}) {
  const pathname = usePathname();
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = () => setAbertoEm(null);
  useFechar(aberto, fechar, raiz, botao);

  return (
    <div ref={raiz} className="relative ml-auto">
      <button
        ref={botao}
        type="button"
        aria-expanded={aberto}
        aria-haspopup="true"
        aria-controls="menu-usuario"
        onClick={() => setAbertoEm(aberto ? null : pathname)}
        className="inline-flex min-h-11 max-w-[11rem] items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-gray-800 hover:bg-marca-50 sm:max-w-xs"
      >
        <span className="truncate">{nomeCurto(nome)}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`size-4 shrink-0 transition-transform ${aberto ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>
      {aberto && (
        <div
          id="menu-usuario"
          className="absolute right-0 top-full z-40 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-2 shadow-lg"
        >
          <div className="flex flex-col gap-1 px-3 py-2">
            <p className="break-words text-sm font-semibold text-gray-900">{nome}</p>
            <p className="break-all text-xs text-gray-600">Usuário: {usuario}</p>
            <span className="mt-1 w-fit rounded-full bg-marca-100 px-2.5 py-0.5 text-xs font-medium text-marca-800">{papel}</span>
          </div>
          <div className="mt-1 flex flex-col border-t border-gray-100 pt-1">
            <Link href="/painel/minha-conta" className="flex min-h-11 items-center rounded-md px-3 text-sm text-gray-800 hover:bg-marca-50">
              Minha conta
            </Link>
            <form action={acaoSair}>
              <button type="submit" className="flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm text-gray-800 hover:bg-marca-50">
                Sair
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
