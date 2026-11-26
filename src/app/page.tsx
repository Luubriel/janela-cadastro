import Link from "next/link";

export default function PaginaInicial() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium text-emerald-700">Associação Janela para o Futuro</p>
        <h1 className="mt-1 text-3xl font-semibold">Cadastro de atendidos</h1>
        <p className="mt-3 text-slate-600">
          O cadastro é feito pelo link enviado pela equipe depois da conversa inicial.
          Se você recebeu um link, abra-o diretamente pelo WhatsApp.
        </p>
        <Link href="/login" className="botao-primario mt-8 inline-block">
          Acesso da equipe
        </Link>
        <p className="mt-6 text-sm">
          <Link href="/privacidade" className="text-slate-600 underline">
            Política de privacidade
          </Link>
        </p>
      </div>
    </main>
  );
}
