// Aviso grande de NIS pendente (#48), usado na ficha e na revisão do formulário.

/** `faltam`: "família" e/ou nomes das crianças (ver `nisPendentes`). Sem pendência, não mostra nada. */
export function AvisoNisPendente({ faltam, children }: { faltam: string[]; children?: React.ReactNode }) {
  if (faltam.length === 0) return null;
  return (
    <div role="alert" className="rounded-lg border-2 border-amber-500 bg-amber-50 px-4 py-3 text-amber-900">
      <p className="text-lg font-bold">NIS pendente</p>
      <p className="font-medium">Falta o NIS de: {faltam.join(", ")}.</p>
      <p className="text-sm">
        {children ?? "É preciso trazer o documento com o NIS (cartão do Bolsa Família ou do CadÚnico)."}
      </p>
    </div>
  );
}
