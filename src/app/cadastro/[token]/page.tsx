import type { Metadata } from "next";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { Logo } from "@/components/logo";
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
      <div className="h-fit w-full max-w-2xl rounded-2xl border border-gray-100 border-t-4 border-t-marca-500 bg-white p-4 shadow-md sm:p-6">
        <div className="mb-5 flex items-center gap-3 sm:gap-4">
          <Logo largura={96} priority className="h-auto w-16 shrink-0 sm:w-24" />
          <div>
            <p className="text-sm font-semibold text-marca-700">Associação Janela para o Futuro</p>
            {valido ? (
              <>
                <h1 className="text-2xl leading-tight font-bold">Cadastro</h1>
                <p className="text-gray-700">
                  Programa: <strong>{ROTULO_PROGRAMA[convite.programa]}</strong>
                </p>
              </>
            ) : (
              <h1 className="text-2xl leading-tight font-bold">Link indisponível</h1>
            )}
          </div>
        </div>
        {valido ? (
          <>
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
            <p role="alert" className="text-gray-700">
              Este link não é mais válido. Fale com a equipe da Janela para o Futuro.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
