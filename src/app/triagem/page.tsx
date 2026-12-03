import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { FormularioTriagemPublica } from "./formulario-triagem-publica";

// Formulário público de triagem (#46): o link vai pelo WhatsApp e no site da ONG. Sem login.
export const metadata: Metadata = {
  title: "Quero participar",
  robots: { index: false, follow: false },
};

export default function PaginaTriagemPublica() {
  return (
    <main className="flex flex-1 justify-center px-4 py-6 sm:py-12">
      <div className="h-fit w-full max-w-xl rounded-2xl border border-gray-100 border-t-4 border-t-marca-500 bg-white p-4 shadow-md sm:p-6">
        <div className="mb-5 flex items-center gap-3 sm:gap-4">
          <Logo largura={96} priority className="h-auto w-16 shrink-0 sm:w-24" />
          <div>
            <p className="text-sm font-semibold text-marca-700">Associação Janela para o Futuro</p>
            <h1 className="text-2xl leading-tight font-bold">Quero participar</h1>
            <p className="text-gray-700">Deixe seu contato e a equipe chama você.</p>
          </div>
        </div>
        <FormularioTriagemPublica />
        <p className="mt-6 text-center text-sm">
          <Link href="/privacidade" className="text-gray-600 underline">
            Como cuidamos dos seus dados (política de privacidade)
          </Link>
        </p>
      </div>
    </main>
  );
}
