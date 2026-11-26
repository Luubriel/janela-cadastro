import { exigirUsuario } from "@/lib/dal";
import { EmConstrucao } from "../em-construcao";

export default async function PaginaCadastros() {
  await exigirUsuario();
  return (
    <EmConstrucao
      titulo="Cadastros"
      descricao="Lista de atendidos com busca, filtros por programa e turno, ficha completa e exportação."
    />
  );
}
