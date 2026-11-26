import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/dal";
import { ROTULO_PAPEL } from "@/lib/rotulos";
import { FormularioSenha } from "./formulario-senha";

export const metadata: Metadata = { title: "Minha conta" };

export default async function PaginaMinhaConta() {
  const usuario = await exigirUsuario(undefined, { permitirTrocaPendente: true });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Minha conta</h1>
        <p className="text-slate-600">
          {usuario.nome} · {usuario.email} · {ROTULO_PAPEL[usuario.papel]}
        </p>
      </div>
      {usuario.trocarSenha && (
        <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Sua senha foi redefinida por um administrador. Defina uma nova senha para continuar usando o
          sistema.
        </p>
      )}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Trocar senha</h2>
        <FormularioSenha />
      </section>
    </div>
  );
}
