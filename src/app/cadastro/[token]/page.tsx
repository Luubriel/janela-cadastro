import type { Metadata } from "next";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { sugestoesDoFormulario } from "@/lib/listas";
import { prisma } from "@/lib/prisma";
import { ROTULO_PROGRAMA } from "@/lib/rotulos";
import { hashToken } from "@/lib/token";
import { enviarCadastroConvite } from "./actions";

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
  // Só os nomes das opções ativas vão para esta página pública.
  const sugestoes = valido ? await sugestoesDoFormulario() : undefined;

  return (
    <main className="flex flex-1 justify-center px-4 py-6 sm:py-12">
      <div className="h-fit w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <p className="text-sm font-medium text-emerald-700">Associação Janela para o Futuro</p>
        {valido ? (
          <>
            <h1 className="mb-1 text-2xl font-semibold">Cadastro</h1>
            <p className="mb-5 text-slate-700">
              Programa: <strong>{ROTULO_PROGRAMA[convite.programa]}</strong>
            </p>
            <FormularioCadastro
              modo="convite"
              acao={enviarCadastroConvite}
              programa={convite.programa}
              token={token}
              sugestoes={sugestoes}
            />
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
