import type { Metadata } from "next";
import Link from "next/link";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { FichaImpressa } from "@/components/ficha-impressa";
import { exigirUsuario } from "@/lib/dal";

export const metadata: Metadata = { title: "Ficha em branco" };

// Ficha em papel para quando faltar internet (#21): mesmos campos, opções e termos do formulário
// (`campos-ficha.ts`, `rotulos.ts`, `termos.ts`), com linhas e caixinhas para preencher à mão.
export default async function PaginaFichaEmBranco() {
  await exigirUsuario();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link href="/painel" className="text-sm text-marca-700 underline">
            ← Início
          </Link>
          <h1 className="text-2xl font-semibold">Ficha em branco</h1>
          <p className="text-gray-600">
            Para preencher à mão quando faltar internet. Depois, a equipe passa os dados para o sistema pela triagem
            (Preencher cadastro agora). Na impressão, escolha papel A4.
          </p>
        </div>
        <BotaoImprimir />
      </div>
      <FichaImpressa dados={null} impressaEm={new Date()} />
    </div>
  );
}
