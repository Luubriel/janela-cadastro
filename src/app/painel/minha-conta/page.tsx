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
        <p className="text-gray-600">
          {usuario.nome} · {ROTULO_PAPEL[usuario.papel]}
        </p>
        <dl className="mt-3 grid max-w-md grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-gray-600">Usuário para entrar</dt>
          <dd className="font-mono font-medium">{usuario.usuario}</dd>
          <dt className="text-gray-600">E-mail</dt>
          <dd>{usuario.email ?? "não informado"}</dd>
        </dl>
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
