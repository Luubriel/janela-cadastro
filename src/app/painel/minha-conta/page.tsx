import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/dal";
import { ROTULO_PAPEL } from "@/lib/rotulos";
import { FormularioSenha } from "./formulario-senha";

export const metadata: Metadata = { title: "Minha conta" };

export default async function PaginaMinhaConta() {
  const usuario = await exigirUsuario();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Minha conta</h1>
        <p className="text-slate-600">
          {usuario.nome} · {usuario.email} · {ROTULO_PAPEL[usuario.papel]}
        </p>
      </div>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Trocar senha</h2>
        <FormularioSenha />
      </section>
    </div>
  );
}
