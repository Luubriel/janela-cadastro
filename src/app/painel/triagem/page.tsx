import { exigirUsuario } from "@/lib/dal";
import { EmConstrucao } from "../em-construcao";

export default async function PaginaTriagem() {
  await exigirUsuario();
  return (
    <EmConstrucao
      titulo="Triagem"
      descricao="Fila de interessados, resultado do estudo de território e geração do link de convite."
    />
  );
}
