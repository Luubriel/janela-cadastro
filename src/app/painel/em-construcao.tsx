export function EmConstrucao({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <p className="mt-2 text-slate-600">{descricao}</p>
      <p className="mt-6 inline-block rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-600">
        Em construção
      </p>
    </div>
  );
}
