import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioCadastro } from "@/components/formulario-cadastro";
import { DADOS_INICIAIS } from "@/lib/cadastro";
import { exigirUsuario } from "@/lib/dal";
import { sugestoesDoFormulario } from "@/lib/listas";
import { textoLocalizacao } from "@/lib/localizacao";
import { prisma } from "@/lib/prisma";
import { criarCadastroDaTriagem } from "./actions";

export const metadata: Metadata = { title: "Cadastro a partir da triagem" };

/** "Preencher cadastro agora": modo entrevista a partir de uma triagem aprovada (#46). */
export default async function PaginaCadastroDaTriagem({ params }: PageProps<"/painel/triagem/[id]/cadastro">) {
  await exigirUsuario();
  const { id } = await params;

  const triagem = await prisma.triagem.findUnique({
    where: { id },
    select: {
      id: true,
      nome: true,
      telefone: true,
      cep: true,
      cidade: true,
      bairro: true,
      status: true,
      pessoaId: true,
      convites: { where: { usadoEm: { not: null } }, select: { pessoaId: true }, take: 1 },
    },
  });
  if (!triagem) notFound();

  const fichaExistente = triagem.pessoaId ?? triagem.convites[0]?.pessoaId ?? null;
  const bloqueio = fichaExistente
    ? "Esta triagem já tem cadastro: cada triagem gera no máximo um cadastro."
    : triagem.convites.length > 0
      ? "O link da ficha desta triagem já foi usado."
      : triagem.status !== "APROVADA"
        ? "Só é possível preencher o cadastro de uma triagem aprovada."
        : null;

  const local = textoLocalizacao(triagem.cidade, triagem.bairro);
  const sugestoes = bloqueio ? undefined : await sugestoesDoFormulario();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <Link href="/painel/triagem?status=APROVADA" className="text-sm text-marca-700 underline">
          ← Triagem
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Cadastro de {triagem.nome}</h1>
        <p className="text-sm text-gray-600">
          {triagem.telefone}
          {local && ` · ${local}`}
        </p>
        {!bloqueio && (
          <p className="mt-2 text-sm text-gray-600">
            Modo entrevista: preencha a ficha do(a) responsável junto com ele(a). Nome, telefone e CEP vêm da
            triagem e podem ser corrigidos. As crianças vão na composição familiar; as inscrições nos programas
            são feitas depois, na ficha.
          </p>
        )}
      </div>

      {bloqueio ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p>{bloqueio}</p>
          <div className="flex flex-wrap gap-3">
            {fichaExistente && (
              <Link href={`/painel/cadastros/${fichaExistente}`} className="botao-primario">
                Abrir a ficha
              </Link>
            )}
            <Link href="/painel/triagem" className="botao-secundario">
              Voltar para a triagem
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <FormularioCadastro
            modo="painel"
            acao={criarCadastroDaTriagem}
            triagemId={triagem.id}
            sugestoes={sugestoes}
            dadosIniciais={{
              ...DADOS_INICIAIS,
              nomeCompleto: triagem.nome,
              telefonePrincipal: triagem.telefone,
              cep: triagem.cep ?? "",
              cidade: triagem.cidade ?? "",
              bairro: triagem.bairro ?? "",
            }}
          />
        </div>
      )}
    </div>
  );
}
