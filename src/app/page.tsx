import Link from "next/link";
import { Logo } from "@/components/logo";

export default function PaginaInicial() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center text-center">
        <Logo largura={224} priority className="mb-6 h-auto w-56" />
        <p className="text-sm font-medium text-marca-700">Associação Janela para o Futuro</p>
        <h1 className="mt-1 text-3xl font-semibold">Cadastro de atendidos</h1>
        <span aria-hidden className="mt-3 h-1 w-16 rounded-full bg-destaque-600" />
        <p className="mt-3 text-gray-600">
          Quer participar das atividades? Deixe seu contato e a equipe chama você pelo WhatsApp.
          Se você recebeu um link de cadastro, abra-o diretamente pelo WhatsApp.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/triagem" className="botao-primario inline-block">
            Quero participar
          </Link>
          <Link href="/login" className="botao-secundario inline-block">
            Acesso da equipe
          </Link>
        </div>
        <p className="mt-6 text-sm">
          <Link href="/privacidade" className="text-gray-600 underline">
            Política de privacidade
          </Link>
        </p>
      </div>
    </main>
  );
}
