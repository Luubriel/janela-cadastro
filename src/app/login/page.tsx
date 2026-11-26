import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUsuarioAtual } from "@/lib/dal";
import { Logo } from "@/components/logo";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin() {
  if (await getUsuarioAtual()) redirect("/painel");

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 border-t-4 border-t-marca-500 bg-white p-6 shadow-md">
        <Logo largura={176} priority className="mx-auto mb-4 h-auto w-44" />
        <p className="text-center text-sm font-medium text-marca-700">Associação Janela para o Futuro</p>
        <h1 className="mb-6 text-center text-2xl font-semibold">Acesso da equipe</h1>
        <FormularioLogin />
      </div>
    </main>
  );
}
