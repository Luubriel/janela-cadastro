import Link from "next/link";
import { exigirUsuario } from "@/lib/dal";
import { EmConstrucao } from "../em-construcao";

export default async function PaginaCadastros() {
  await exigirUsuario();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/painel/cadastros/novo" className="botao-primario inline-block">
          Novo cadastro
        </Link>
      </div>
      <EmConstrucao
        titulo="Cadastros"
        descricao="Lista de atendidos com busca, filtros por programa e turno, ficha completa e exportação."
      />
    </div>
  );
}
