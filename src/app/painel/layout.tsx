import Link from "next/link";
import { sair } from "@/app/login/actions";
import { Logo } from "@/components/logo";
import { exigirUsuario } from "@/lib/dal";
import { ROTULO_PAPEL } from "@/lib/rotulos";
import { MenuUsuario, NavPainel } from "./menu-painel";

const MENU = [
  { href: "/painel", rotulo: "Início" },
  { href: "/painel/triagem", rotulo: "Triagem" },
  { href: "/painel/cadastros", rotulo: "Cadastros" },
];

const MENU_ADMIN = [
  { href: "/painel/usuarios", rotulo: "Usuários" },
  { href: "/painel/listas", rotulo: "Listas" },
  { href: "/painel/configuracoes/programas", rotulo: "Configurações" },
];

export default async function LayoutPainel({ children }: LayoutProps<"/painel">) {
  // O layout só busca o usuário para o cabeçalho (e precisa deixar passar quem tem troca de
  // senha pendente, senão "Minha conta" nunca abriria); cada página e Server Action
  // também chama exigirUsuario(), porque layouts não re-renderizam ao navegar.
  const usuario = await exigirUsuario(undefined, { permitirTrocaPendente: true });

  return (
    <div className="flex flex-1 flex-col">
      <header className="relative border-b print:hidden border-gray-200 border-t-4 border-t-marca-500 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 md:gap-x-4">
          <Link href="/painel" aria-label="Janela para o Futuro: início" className="flex min-h-11 items-center gap-2 font-semibold text-marca-700">
            <Logo largura={44} priority decorativa className="h-auto w-11" />
            <span className="hidden lg:inline">Janela para o Futuro</span>
          </Link>
          <NavPainel itens={[...MENU, ...(usuario.papel === "ADMIN" ? MENU_ADMIN : [])]} />
          <MenuUsuario nome={usuario.nome} usuario={usuario.usuario} papel={ROTULO_PAPEL[usuario.papel]} acaoSair={sair} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
