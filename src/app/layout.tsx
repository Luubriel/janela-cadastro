import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Cadastro · Janela para o Futuro",
    template: "%s · Janela para o Futuro",
  },
  description: "Sistema de cadastro da Associação Janela para o Futuro.",
  // Sistema interno: não deve aparecer em buscadores.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {process.env.NEXT_PUBLIC_AMBIENTE === "demo" && (
          <div
            role="note"
            className="sticky top-0 z-50 border-b print:static border-amber-300 bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-900"
          >
            Ambiente de demonstração · dados fictícios
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
