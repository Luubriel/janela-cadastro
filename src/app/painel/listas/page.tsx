import type { Metadata } from "next";
import { TipoOpcao } from "@/generated/prisma/enums";
import { exigirUsuario } from "@/lib/dal";
import { ROTULO_TIPO_OPCAO } from "@/lib/listas";
import { prisma } from "@/lib/prisma";
import { FormularioNovaOpcao, LinhaOpcao } from "./componentes";

export const metadata: Metadata = { title: "Listas" };

export default async function PaginaListas() {
  await exigirUsuario(["ADMIN"]);
  const opcoes = await prisma.opcaoLista.findMany({ orderBy: { nome: "asc" } });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Listas</h1>
        <p className="text-gray-600">
          Opções sugeridas nos formulários. Nada é apagado: opções desativadas deixam de ser sugeridas, mas os
          cadastros antigos continuam iguais.
        </p>
      </div>

      {/* A lista de bairros atendidos saiu das telas (#46): a ONG atende Taboão da Serra inteira e a
          triagem mostra o bairro pelo CEP. Os dados continuam guardados no banco. */}
      {Object.values(TipoOpcao)
        .filter((tipo) => tipo !== "BAIRRO_ATENDIDO")
        .map((tipo) => (
        <section key={tipo} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{ROTULO_TIPO_OPCAO[tipo]}</h2>
          <FormularioNovaOpcao tipo={tipo} />
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
            {opcoes
              .filter((o) => o.tipo === tipo)
              .map((o) => (
                <LinhaOpcao key={o.id} id={o.id} nome={o.nome} ativo={o.ativo} />
              ))}
            {!opcoes.some((o) => o.tipo === tipo) && (
              <li className="px-4 py-4 text-sm text-gray-600">Nenhuma opção cadastrada.</li>
            )}
          </ul>
        </section>
        ))}
    </div>
  );
}
