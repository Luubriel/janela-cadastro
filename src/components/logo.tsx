import Image from "next/image";

// Logo oficial (PNG 384x350 com fundo transparente), servida pelo próprio app (CSP: img-src 'self').
export function Logo({
  largura,
  className = "",
  priority = false,
  decorativa = false,
}: {
  largura: number;
  className?: string;
  priority?: boolean;
  /** Use quando o nome da ONG já aparece em texto ao lado (evita leitura duplicada). */
  decorativa?: boolean;
}) {
  return (
    <Image
      src="/logo-janela-para-o-futuro.png"
      alt={decorativa ? "" : "Logo da Associação Janela para o Futuro: uma janela de madeira aberta com uma família desenhada"}
      width={largura}
      height={Math.round((largura * 348) / 384)}
      priority={priority}
      className={className}
    />
  );
}
