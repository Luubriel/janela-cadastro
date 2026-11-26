# Arquitetura

## Tecnologias e motivos

| Tecnologia | Para que serve aqui | Por que foi escolhida |
|---|---|---|
| **Next.js 16** (App Router) | Telas e lógica do servidor no mesmo projeto | Server Components e Server Actions evitam uma API separada; um único deploy |
| **React 19** + **TypeScript** | Interface e tipos | Erros de tipo aparecem antes de rodar; os tipos do banco vêm do Prisma |
| **Tailwind CSS 4** | Estilo | Telas responsivas (uso no celular) sem escrever CSS à parte |
| **Prisma 7** + `@prisma/adapter-pg` | Acesso ao banco e migrações | Schema legível, migrações versionadas, consultas tipadas |
| **PostgreSQL** | Banco de dados | Hospedagem gratuita (Neon), listas (arrays), `unaccent` para busca sem acento, restrições (veja [decisoes.md](decisoes.md)) |
| **Zod 4** | Validação de formulários | A mesma validação protege todas as entradas no servidor |
| **scrypt** (módulo `node:crypto`) | Hash de senhas | Nativo do Node, sem biblioteca extra |
| **Vercel + Neon** (planejado) | Hospedagem | Camadas gratuitas, adequadas a uma ONG; ainda não publicado (issue #2) |

O **Cache Components** do Next.js está **desligado** de propósito (ver [decisoes.md](decisoes.md)).

## Estrutura de pastas

```
prisma/
  schema.prisma          modelo de dados
  migrations/            migrações SQL (inclui a extensão unaccent)
  seed.ts                cria o primeiro administrador (ADMIN_* no .env)
src/
  app/
    page.tsx             página inicial
    login/               entrar e sair
    cadastro/[token]/    ficha por convite (sem login; o token é a credencial)
    privacidade/         política de privacidade
    painel/              área restrita da equipe
      triagem/           interessados, resultado da triagem, geração de convite
      cadastros/         lista, novo, ficha [id], edição, resumo Gerando Falcões, exportar (Route Handler)
      usuarios/          gestão da equipe (ADMIN)
      listas/            CRAS, UBS e bairros atendidos (ADMIN)
      minha-conta/       troca de senha
  components/
    formulario-cadastro.tsx   formulário em 6 etapas (usado no convite e no painel)
  lib/
    dal.ts               verificação de login e papéis
    sessao.ts, senha.ts, token.ts   sessões, hash de senha, tokens
    auditoria.ts         registro de ações (log)
    cadastro.ts, cadastro-ficha.ts, cadastro-servidor.ts   validação e gravação da ficha
    vagas.ts             controle de vagas (trava por turno)
    csv.ts               montagem de CSV seguro
    gerando-falcoes.ts   campos do resumo para a Gerando Falcões
    termos.ts            textos e versão dos termos
    listas.ts, rotulos.ts, formatar.ts, mascaras.ts, busca-cadastros.ts, observacoes.ts, prisma.ts
  generated/prisma/      cliente gerado pelo Prisma (não editar)
```

## Componentes

```mermaid
flowchart LR
    subgraph NAV["Navegador (celular ou computador)"]
        UI["Páginas React<br/>(formulário em etapas)"]
        VC["Consulta de CEP"]
    end
    VIACEP["ViaCEP<br/>(serviço público de CEP)"]
    subgraph NEXT["Next.js (servidor)"]
        SC["Server Components<br/>(páginas do painel)"]
        SA["Server Actions<br/>(gravar, aprovar, login...)"]
        RH["Route Handler<br/>(exportar CSV)"]
        DAL["dal.ts<br/>(login e papéis)"]
    end
    PRISMA["Prisma Client"]
    PG[("PostgreSQL")]

    UI -->|"abre páginas"| SC
    UI -->|"envia formulários"| SA
    UI -->|"baixa CSV"| RH
    VC -->|"busca o CEP direto do navegador"| VIACEP
    SC --> DAL
    SA --> DAL
    RH --> DAL
    SC --> PRISMA
    SA --> PRISMA
    RH --> PRISMA
    DAL --> PRISMA
    PRISMA --> PG
```

Pontos importantes:

- A consulta de **CEP** é feita pelo **navegador** (`fetch` ao ViaCEP em `formulario-cadastro.tsx`), não pelo servidor. O CEP digitado é enviado a esse serviço público; o preenchimento do endereço é só uma facilidade.
- Toda gravação passa por **Server Actions**, que validam os dados com Zod no servidor. A única rota HTTP própria, além das páginas, é a exportação (`/painel/cadastros/exportar`).

## Camada de acesso (`src/lib/dal.ts`)

O *Data Access Layer* concentra a verificação de login:

- `getUsuarioAtual()` lê o cookie, busca a sessão pelo **hash** do token e devolve o usuário, ou `null` se a sessão não existe, expirou ou o usuário está inativo. Usa `cache` do React para consultar o banco uma vez por requisição.
- `exigirUsuario(papeis?)` redireciona para `/login` se não houver sessão, e para `/painel?erro=sem-permissao` se o papel não estiver na lista.
- `podeVerObservacoes(usuario)` é verdadeiro só para `ADMIN` e `TECNICO`.

Como layouts do Next.js não são reavaliados a cada navegação, **cada página e cada Server Action chama `exigirUsuario()`** por conta própria. O layout do painel também chama, mas só para mostrar o cabeçalho.

## Autenticação e sessões

- **Login próprio**, sem biblioteca (veja [decisoes.md](decisoes.md)).
- Senha com **scrypt** (sal aleatório de 16 bytes), formato `scrypt$sal$hash`, comparada com `timingSafeEqual`. Quando o e-mail não existe, o sistema compara com um hash "falso", para a resposta demorar o mesmo tempo e não revelar quais e-mails existem.
- Ao entrar, é gerado um **token aleatório** (32 bytes). O navegador guarda o token no cookie `jpf_sessao`; o banco guarda só o **SHA-256** dele, na tabela `sessao`.
- Cookie: `httpOnly`, `sameSite=lax`, `secure` em produção. A sessão dura **8 horas**.
- Ao **trocar a senha**, as outras sessões da pessoa são apagadas (a atual continua). Ao **sair**, a sessão é apagada do banco.
- Papéis: `ADMIN`, `TECNICO` e `EQUIPE` (veja [seguranca-e-lgpd.md](seguranca-e-lgpd.md)).

## Controle de vagas

O programa Famílias tem **15 vagas por turno** (`VAGAS_POR_TURNO`). Ao aprovar ou trocar o turno, o sistema usa uma transação com `pg_advisory_xact_lock` por ano e turno (`src/lib/vagas.ts`) e só então conta as inscrições ativas. Assim, duas aprovações ao mesmo tempo não passam do limite.

## Hospedagem planejada

Ainda **não publicado** (issue #2). O plano:

- **Vercel** para a aplicação e **Neon** para o PostgreSQL gerenciado.
- `DATABASE_URL` com a conexão do Neon; `NEXT_PUBLIC_APP_URL` com o endereço público (usado para montar o link dos convites).
- `npm run build` (gera o cliente Prisma e compila) e `npm run db:deploy` para aplicar as migrações.
- Subdomínio desejado: `cadastro.janelaparaofuturo.org.br` (issue #17).
