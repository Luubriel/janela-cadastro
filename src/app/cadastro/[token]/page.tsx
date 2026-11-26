import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA } from "@/lib/rotulos";
import { hashToken } from "@/lib/token";

// Rota pública (sem login) e sempre dinâmica: a validade do link nunca pode vir de cache.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cadastro",
  robots: { index: false, follow: false },
  // O token vai na URL: não repassa o endereço para outros sites.
  referrer: "no-referrer",
};

export default async function PaginaCadastro({ params }: PageProps<"/cadastro/[token]">) {
  const { token } = await params;

  const convite = await prisma.convite.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { programa: true, expiraEm: true, usadoEm: true },
  });
  const valido = convite && !convite.usadoEm && convite.expiraEm > new Date();

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-emerald-700">Associação Janela para o Futuro</p>
        {valido ? (
          <>
            <h1 className="mb-3 text-2xl font-semibold">Bem-vinda(o) ao cadastro</h1>
            <p className="text-slate-700">
              Programa: <strong>{ROTULO_PROGRAMA[convite.programa]}</strong>
            </p>
            <p className="mt-4 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
              O formulário de cadastro estará disponível em breve. Guarde este link.
            </p>
          </>
        ) : (
          <>
            <h1 className="mb-3 text-2xl font-semibold">Link indisponível</h1>
            <p role="alert" className="text-slate-700">
              Este link não é mais válido. Fale com a equipe da Janela para o Futuro.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
