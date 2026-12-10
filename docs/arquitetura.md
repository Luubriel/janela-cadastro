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
| **Vercel + Neon** | Hospedagem (publicado em https://janela-cadastro.vercel.app) | Camadas gratuitas, adequadas a uma ONG; função e banco na região de São Paulo |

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
    triagem/             formulário público de triagem (sem login; campo-isca e limite por IP)
    cadastro/[token]/    ficha por convite (sem login; o token é a credencial)
    privacidade/         política de privacidade
    painel/              área restrita da equipe
      triagem/           fila por ordem de chegada, resultado (modais), link da ficha (convite)
        [id]/cadastro/   "Preencher cadastro agora": modo entrevista a partir da triagem aprovada
      cadastros/         lista, ficha [id], edição, resumo Gerando Falcões, exportar (Route Handler);
                         "novo" só explica que o cadastro começa pela triagem
      usuarios/          gestão da equipe (ADMIN)
      listas/            CRAS e UBS (ADMIN)
      configuracoes/programas/   programas: criar, renomear, ativar/desativar (ADMIN)
      minha-conta/       troca de senha
  components/
    formulario-cadastro.tsx   formulário em etapas (usado no convite, no modo entrevista e na edição)
    campos-localizacao.tsx    CEP com ViaCEP + cidade e bairro editáveis (triagem pública e do painel)
    modal.tsx                 janela modal acessível com <dialog> (ações da fila de triagem)
  lib/
    dal.ts               verificação de login e papéis
    sessao.ts, senha.ts, token.ts   sessões, hash de senha, tokens
    limite-login.ts      limite de tentativas de login (tabela tentativa_login)
    limite-triagem.ts    limite do formulário público: 5 envios por hora por IP (tabela envio_triagem_publica)
    triagem.ts           validação (Zod) e opções de origem da triagem, iguais no painel e no site
    localizacao.ts       "Taboão da Serra · bairro" ou só a cidade; regra do selo "Sítio das Madres"
    faixa-etaria.ts      datas e idade (fuso de São Paulo)
    programa-scfv.ts     exceção fixa do SCFV: turno e aviso de faixa etária (6 a 11 anos e 11 meses)
    programas.ts, programas-servidor.ts   tipos, códigos internos (SCFV, DECOLAGEM) e consulta dos programas
    duplicidade.ts       alerta de possível cadastro duplicado
    erro-log.ts          resumo de erros sem dados pessoais para o log do servidor
    auditoria.ts         registro de ações (log)
    cadastro.ts, cadastro-ficha.ts, cadastro-servidor.ts   validação e gravação da ficha
    csv.ts, zip.ts       montagem de CSV seguro e do ZIP do backup (sem dependências)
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
        SA["Server Actions<br/>(gravar, inscrever, login...)"]
        RH["Route Handler<br/>(exportar CSV/ZIP, POST)"]
        DAL["dal.ts<br/>(login e papéis)"]
    end
    PRISMA["Prisma Client"]
    PG[("PostgreSQL")]

    UI -->|"abre páginas"| SC
    UI -->|"envia formulários"| SA
    UI -->|"baixa CSV ou ZIP (POST)"| RH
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

- A consulta de **CEP** é feita pelo **navegador** (`fetch` ao ViaCEP em `formulario-cadastro.tsx` e `campos-localizacao.tsx`), não pelo servidor. O CEP digitado é enviado a esse serviço público; o preenchimento do endereço é só uma facilidade.
- Toda gravação passa por **Server Actions**, que validam os dados com Zod no servidor. A única rota HTTP própria, além das páginas, é a exportação (`/painel/cadastros/exportar`), que só aceita **POST** (formulário na lista de cadastros) e confere a origem da requisição.
- **Cabeçalhos de segurança** (`next.config.ts`): `Content-Security-Policy` (`default-src 'self'`, `script-src 'self' 'unsafe-inline'`, `connect-src 'self' https://viacep.com.br`, `form-action 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` e `X-Powered-By` desligado. A CSP é **sem nonce** (o Next precisa de scripts inline para hidratar); manter assim evita renderizar todas as páginas a cada requisição só por causa disso.
- A **busca** de cadastros por nome ou CPF não vai na URL: o formulário usa uma Server Action e o termo fica num cookie `httpOnly` de 10 minutos (`busca-actions.ts`).

## Camada de acesso (`src/lib/dal.ts`)

O *Data Access Layer* concentra a verificação de login:

- `getUsuarioAtual()` lê o cookie, busca a sessão pelo **hash** do token e devolve o usuário, ou `null` se a sessão não existe, expirou ou o usuário está inativo. Usa `cache` do React para consultar o banco uma vez por requisição.
- `exigirUsuario(papeis?)` redireciona para `/login` se não houver sessão, e para `/painel?erro=sem-permissao` se o papel não estiver na lista.
- `podeVerObservacoes(usuario)` é verdadeiro para qualquer usuário logado e ativo (#40).

Como layouts do Next.js não são reavaliados a cada navegação, **cada página e cada Server Action chama `exigirUsuario()`** por conta própria. O layout do painel também chama, mas só para mostrar o cabeçalho.

## Autenticação e sessões

- **Login próprio**, sem biblioteca (veja [decisoes.md](decisoes.md)).
- Senha com **scrypt** (sal aleatório de 16 bytes), formato `scrypt$sal$hash`, comparada com `timingSafeEqual`. Quando o usuário (ou o e-mail, aceito na transição) não existe, o sistema compara com um hash "falso", para a resposta demorar o mesmo tempo e não revelar quais usuários existem.
- Ao entrar, é gerado um **token aleatório** (32 bytes). O navegador guarda o token no cookie `jpf_sessao`; o banco guarda só o **SHA-256** dele, na tabela `sessao`.
- Cookie: `httpOnly`, `sameSite=lax`, `secure` em produção. A sessão expira após **2 horas sem uso** (a expiração é renovada no máximo a cada 15 minutos) e nunca passa de **8 horas** desde o login.
- Ao **trocar a senha**, as outras sessões da pessoa são apagadas (a atual continua). Ao **sair**, a sessão é apagada do banco.
- Login por **nome de usuário** (`usuario.usuario`); o e-mail é opcional e, na transição, também é aceito.
- Papéis: `ADMIN` e `COLABORADOR` (veja [seguranca-e-lgpd.md](seguranca-e-lgpd.md)).

## Programas e a exceção do SCFV

Os programas ficam na tabela `programa`, mantida pelo Administrador em **Configurações** (`/painel/configuracoes/programas`, com logs `CRIAR_PROGRAMA` e `ALTERAR_PROGRAMA`). Cada programa tem só nome e situação (ativo ou desativado); nada é apagado, para manter o histórico, e as listas de escolha (triagem, cadastro e nova inscrição) mostram só os ativos. Não há limite de vagas: inscrever já cria a inscrição ativa, em um passo (#53), ou direto na lista de espera, se a equipe marcar.

O campo `codigo` (não editável na tela) marca os dois comportamentos internos: `SCFV`, a única regra fixa por programa (turno na inscrição e aviso, sem bloqueio, se a idade estiver fora de 6 a 11 anos e 11 meses), centralizada em `src/lib/programa-scfv.ts`; e `DECOLAGEM`, que mostra o resumo e a marcação da Gerando Falcões, para as participantes com identidade de gênero mulher cis ou trans e, com um aviso, para quem não tem identidade registrada (o Decolagem da ONG é aberto a homens, o da GF não; não é validação de inscrição). Como o nome pode mudar, o código nunca depende dele.

## Hospedagem

O sistema **já está publicado** em https://janela-cadastro.vercel.app (issue #2, concluída):

- **Vercel** (função na região de São Paulo, `vercel.json`) para a aplicação e **Neon** (AWS São Paulo) para o PostgreSQL gerenciado. Cada push na `main` publica automaticamente.
- `DATABASE_URL` com a conexão do Neon; `NEXT_PUBLIC_APP_URL` com o endereço público (usado para montar o link dos convites).
- A Vercel **não roda migrações**: depois de criar uma migração, aplique-a no Neon com `npm run db:deploy:prod` (veja o [README](../README.md)).
- Subdomínio desejado: `cadastro.janelaparaofuturo.org.br` (issue #17, pendente).
