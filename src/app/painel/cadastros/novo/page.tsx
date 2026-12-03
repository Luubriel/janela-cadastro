import type { Metadata } from "next";
import Link from "next/link";
import { exigirUsuario } from "@/lib/dal";

export const metadata: Metadata = { title: "Novo cadastro" };

// O "Novo cadastro" avulso saiu (#46): todo cadastro passa pela triagem. Este endereço continua
// existindo (favoritos, guia antigo) só para explicar o caminho novo.
export default async function PaginaNovoCadastro() {
  await exigirUsuario();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">O cadastro começa pela triagem</h1>
      <div role="status" className="flex flex-col gap-3 rounded-xl border border-marca-200 bg-marca-50 p-4 text-marca-900">
        <p>
          Para cadastrar uma família, registre a pessoa na <strong>Triagem</strong> (ou peça que ela preencha o
          link da triagem) e aprove. Na triagem aprovada, escolha <strong>Preencher cadastro agora</strong> para
          fazer a ficha com ela ou <strong>Enviar link da ficha</strong> para ela preencher pelo celular.
        </p>
        <div>
          <Link href="/painel/triagem" className="botao-primario">
            Ir para a triagem
          </Link>
        </div>
      </div>
    </div>
  );
}
