import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { pessoaParaDados } from "@/lib/cadastro-ficha";
import { exigirUsuario } from "@/lib/dal";
import { sugestoesDoFormulario } from "@/lib/listas";
import { prisma } from "@/lib/prisma";
import { editarCadastro } from "./actions";

export const metadata: Metadata = { title: "Editar ficha" };

export default async function PaginaEditarFicha({ params }: PageProps<"/painel/cadastros/[id]/editar">) {
  await exigirUsuario();
  const { id } = await params;
  const sugestoes = await sugestoesDoFormulario();

  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      membrosFamilia: { orderBy: { nome: "asc" } },
      inscricoes: { select: { programa: true } },
      consentimentos: { where: { tipo: "DADOS_SENSIVEIS" }, orderBy: { aceitoEm: "desc" }, take: 1 },
    },
  });
  if (!pessoa) notFound();
  if (pessoa.anonimizadaEm) redirect(`/painel/cadastros/${pessoa.id}`);

  const programa = pessoa.inscricoes.find((i) => i.programa === "FAMILIAS")?.programa ??
    pessoa.inscricoes[0]?.programa ?? "MULHERES";
  const c = pessoa.consentimentos[0];
  const dados = pessoaParaDados(pessoa, programa, Boolean(c?.aceito && !c.revogadoEm));

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <Link href={`/painel/cadastros/${pessoa.id}`} className="text-sm text-emerald-800 underline">
          ← Voltar para a ficha
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Editar ficha</h1>
        <p className="text-sm text-slate-600">{pessoa.nomeSocial ?? pessoa.nomeCompleto}</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <FormularioCadastro
          modo="edicao"
          acao={editarCadastro}
          programa={programa}
          dadosIniciais={dados}
          pessoaId={pessoa.id}
          sugestoes={sugestoes}
        />
      </div>
    </div>
  );
}
