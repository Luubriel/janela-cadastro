import Link from "next/link";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { exigirUsuario } from "@/lib/dal";
import { sugestoesDoFormulario } from "@/lib/listas";
import { criarCadastroPainel } from "./actions";

export default async function PaginaNovoCadastro() {
  await exigirUsuario();
  const sugestoes = await sugestoesDoFormulario();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <Link href="/painel/cadastros" className="text-sm text-emerald-800 underline">
          ← Cadastros
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Novo cadastro</h1>
        <p className="text-sm text-slate-600">Modo entrevista: preencha a ficha junto com a pessoa atendida.</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <FormularioCadastro modo="painel" acao={criarCadastroPainel} sugestoes={sugestoes} />
      </div>
    </div>
  );
}
