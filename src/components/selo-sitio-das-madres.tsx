/** Selo de quem é do Sítio das Madres (#50). A regra fica em `ehSitioDasMadres` (src/lib/localizacao.ts). */
export function SeloSitioDasMadres({ className = "" }: { className?: string }) {
  return (
    <span
      className={`w-fit rounded-full border border-marca-600 px-2.5 py-0.5 text-xs font-medium text-marca-800 ${className}`}
    >
      Sítio das Madres
    </span>
  );
}
