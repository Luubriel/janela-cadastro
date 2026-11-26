import Link from "next/link";
import { sair } from "@/app/login/actions";
import { Logo } from "@/components/logo";
import { exigirUsuario } from "@/lib/dal";
import { ROTULO_PAPEL } from "@/lib/rotulos";

const MENU = [
  { href: "/painel", rotulo: "Início" },
  { href: "/painel/triagem", rotulo: "Triagem" },
  { href: "/painel/cadastros", rotulo: "Cadastros" },
];

const MENU_ADMIN = [
  { href: "/painel/usuarios", rotulo: "Usuários" },
  { href: "/painel/listas", rotulo: "Listas" },
  { href: "/painel/configuracoes/vagas", rotulo: "Configurações" },
];

export default async function LayoutPainel({ children }: LayoutProps<"/painel">) {
  // O layout só busca o usuário para o cabeçalho (e precisa deixar passar quem tem troca de
  // senha pendente, senão "Minha conta" nunca abriria); cada página e Server Action
  // também chama exigirUsuario(), porque layouts não re-renderizam ao navegar.
  const usuario = await exigirUsuario(undefined, { permitirTrocaPendente: true });

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-gray-200 border-t-4 border-t-marca-500 bg-white shadow-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
          <Link href="/painel" className="flex min-h-11 items-center gap-2 font-semibold text-marca-700">
            <Logo largura={44} priority decorativa className="h-auto w-11" />
            Janela para o Futuro
          </Link>
          <nav className="flex gap-1 text-sm">
            {[...MENU, ...(usuario.papel === "ADMIN" ? MENU_ADMIN : [])].map((item) => (
              <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center rounded-md px-3 text-gray-700 hover:bg-marca-50 hover:text-marca-800">
                {item.rotulo}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/painel/minha-conta" className="inline-flex min-h-11 items-center text-gray-700 hover:text-marca-800">
              {usuario.nome} · {ROTULO_PAPEL[usuario.papel]} (minha conta)
            </Link>
            <form action={sair}>
              <button type="submit" className="min-h-11 px-2 text-gray-700 underline hover:text-marca-800">
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
