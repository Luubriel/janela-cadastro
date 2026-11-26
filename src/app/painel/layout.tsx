import Link from "next/link";
import { sair } from "@/app/login/actions";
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
];

export default async function LayoutPainel({ children }: LayoutProps<"/painel">) {
  // O layout só busca o usuário para o cabeçalho (e precisa deixar passar quem tem troca de
  // senha pendente, senão "Minha conta" nunca abriria); cada página e Server Action
  // também chama exigirUsuario(), porque layouts não re-renderizam ao navegar.
  const usuario = await exigirUsuario(undefined, { permitirTrocaPendente: true });

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/painel" className="font-semibold text-emerald-800">
            Janela para o Futuro
          </Link>
          <nav className="flex gap-4 text-sm">
            {[...MENU, ...(usuario.papel === "ADMIN" ? MENU_ADMIN : [])].map((item) => (
              <Link key={item.href} href={item.href} className="text-slate-600 hover:text-slate-900">
                {item.rotulo}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/painel/minha-conta" className="text-slate-600 hover:text-slate-900">
              {usuario.nome} · {ROTULO_PAPEL[usuario.papel]} (minha conta)
            </Link>
            <form action={sair}>
              <button type="submit" className="text-slate-600 underline hover:text-slate-900">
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
