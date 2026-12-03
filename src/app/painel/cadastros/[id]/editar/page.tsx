import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { registrarLog } from "@/lib/auditoria";
import { pessoaParaDados } from "@/lib/cadastro-ficha";
import { exigirUsuario } from "@/lib/dal";
import { sugestoesDoFormulario } from "@/lib/listas";
import { prisma } from "@/lib/prisma";
import { editarCadastro } from "./actions";

export const metadata: Metadata = { title: "Editar ficha" };

export default async function PaginaEditarFicha({ params }: PageProps<"/painel/cadastros/[id]/editar">) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const sugestoes = await sugestoesDoFormulario();

  const pessoa = await prisma.pessoa.findUnique({
    where: { id },
    include: {
      membrosFamilia: { orderBy: { nome: "asc" }, include: { crianca: true } },
      consentimentos: { where: { tipo: "DADOS_SENSIVEIS" }, orderBy: { aceitoEm: "desc" }, take: 1 },
    },
  });
  if (!pessoa) notFound();
  if (pessoa.anonimizadaEm) redirect(`/painel/cadastros/${pessoa.id}`);
  // Criança: os dados dela são editados na composição familiar do responsável.
  if (pessoa.responsavelId) redirect(`/painel/cadastros/${pessoa.responsavelId}/editar`);

  const c = pessoa.consentimentos[0];
  const dados = pessoaParaDados(pessoa, Boolean(c?.aceito && !c.revogadoEm));
  // O formulário traz o motivo da procura das crianças (dado muito sensível): o acesso fica no log.
  if (pessoa.membrosFamilia.some((m) => m.crianca)) {
    await registrarLog(usuario.id, "VER_MOTIVO_PROCURA", "Pessoa", pessoa.id);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <Link href={`/painel/cadastros/${pessoa.id}`} className="text-sm text-marca-700 underline">
          ← Voltar para a ficha
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Editar ficha</h1>
        <p className="text-sm text-gray-600">{pessoa.nomeSocial ?? pessoa.nomeCompleto}</p>
      </div>
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <FormularioCadastro
          modo="edicao"
          acao={editarCadastro}
          dadosIniciais={dados}
          pessoaId={pessoa.id}
          sugestoes={sugestoes}
        />
      </div>
    </div>
  );
}
