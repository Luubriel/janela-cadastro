import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUsuarioAtual } from "@/lib/dal";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin() {
  if (await getUsuarioAtual()) redirect("/painel");

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-emerald-700">Associação Janela para o Futuro</p>
        <h1 className="mb-6 text-2xl font-semibold">Acesso da equipe</h1>
        <FormularioLogin />
      </div>
    </main>
  );
}
