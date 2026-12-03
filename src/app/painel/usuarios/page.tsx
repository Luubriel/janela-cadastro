import type { Metadata } from "next";
import { exigirUsuario } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { ROTULO_PAPEL } from "@/lib/rotulos";
import { BotaoAtivo } from "./botao-ativo";
import { BotaoRedefinirSenha } from "./botao-redefinir-senha";
import { FormularioNovoUsuario } from "./formulario-novo-usuario";

export const metadata: Metadata = { title: "Usuários" };

export default async function PaginaUsuarios() {
  const admin = await exigirUsuario(["ADMIN"]);
  const usuarios = await prisma.usuario.findMany({
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Usuários da equipe</h1>
        <p className="text-gray-600">
          Usuários desativados não conseguem entrar, mas continuam no histórico de auditoria.
        </p>
      </div>

      <section className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 text-gray-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Usuário</th>
              <th className="px-4 py-3 font-medium">E-mail</th>
              <th className="px-4 py-3 font-medium">Papel</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {usuarios.map((u) => (
              <tr key={u.id} className={u.ativo ? undefined : "text-gray-500"}>
                <td className="px-4 py-3">{u.nome}</td>
                <td className="px-4 py-3 font-mono">{u.usuario}</td>
                <td className="px-4 py-3">{u.email ?? <span className="text-gray-500">—</span>}</td>
                <td className="px-4 py-3">{ROTULO_PAPEL[u.papel]}</td>
                <td className="px-4 py-3">
                  {u.ativo ? "Ativo" : "Desativado"}
                  {u.trocarSenha && <span className="block text-xs text-amber-700">Troca de senha pendente</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-end gap-2">
                    {u.id !== admin.id && <BotaoRedefinirSenha id={u.id} nome={u.nome} />}
                    <BotaoAtivo id={u.id} ativo={u.ativo} desabilitado={u.id === admin.id} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Novo usuário</h2>
        <FormularioNovoUsuario />
      </section>
    </div>
  );
}
