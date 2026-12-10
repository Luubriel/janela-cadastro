# Cadastro · Janela para o Futuro

Sistema de cadastro próprio da **Associação Janela para o Futuro** (Taboão da Serra/SP), desenvolvido como Projeto de Extensão do curso de ADS da UniFECAF.

## Problema

- O cadastro dos programas da ONG (como o **SCFV**, para crianças) é feito em fichas de papel.
- Os dados das mulheres do **Decolagem** ficam apenas no sistema da **Gerando Falcões**, parceira da ONG. Se a parceria terminar, a ONG perde essas informações.

## Solução

Um cadastro único, que é a fonte oficial dos dados da ONG:

1. **Interesse e triagem:** a pessoa preenche sozinha o formulário curto de triagem (`/triagem`, link do site e do WhatsApp) ou a equipe registra os dados dela. Todo cadastro passa pela triagem.
2. **Resultado:** na fila, por ordem de chegada, a equipe aprova, coloca na lista de espera, marca fora da área ou recusa.
3. **Cadastro:** com a triagem aprovada, a equipe preenche a ficha com a pessoa (modo entrevista) ou envia um link único e com validade pelo WhatsApp. Cada triagem gera um cadastro.
5. **Painel:** a equipe revisa, inscreve nos programas (criados pelo administrador), registra observações técnicas e exporta os dados.

## Tecnologias

- [Next.js 16](https://nextjs.org/) (App Router, Server Actions) + TypeScript + Tailwind CSS
- PostgreSQL com [Prisma 7](https://www.prisma.io/)
- Produção: Vercel + Neon (PostgreSQL gerenciado)

## Como rodar localmente

Pré-requisito: Node.js 20 ou superior.

```bash
npm install
cp .env.example .env        # no Windows: copy .env.example .env
npm run db:dev              # sobe um PostgreSQL local (Prisma Dev)
```

O comando `db:dev` mostra uma URL **TCP** (`postgres://postgres:postgres@localhost:...`). Copie essa URL para `DATABASE_URL` no `.env`, depois:

```bash
npm run db:migrate          # cria as tabelas
npm run db:seed             # cria o administrador definido no .env
npm run dev                 # http://localhost:3000
```

Acesse `http://localhost:3000/login` com o `ADMIN_USUARIO` e a `ADMIN_SENHA` do `.env` (o login é pelo **nome de usuário**; se `ADMIN_USUARIO` ficar vazio, ele sai do `ADMIN_EMAIL`, parte antes do @).

## Scripts úteis

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run db:dev` | PostgreSQL local para desenvolvimento |
| `npm run db:migrate` | Cria/aplica migrações após mudar `prisma/schema.prisma` |
| `npm run db:deploy` | Aplica migrações em produção |
| `npm run db:seed` | Cria o primeiro administrador |
| `npm run db:deploy:prod` | Aplica as migrações no banco de produção (lê `.env.production.local`) |
| `npm run db:seed:prod` | Cria o primeiro administrador no banco de produção (lê `.env.production.local`) |
| `npm run db:deploy:demo` | Aplica as migrações no banco de demonstração (lê `.env.demo.local`; recusa rodar em produção) |
| `npm run db:seed:demo` | Popula o banco de demonstração com dados fictícios (lê `.env.demo.local`) |
| `npm run db:studio` | Interface visual para ver os dados do banco |

## Deploy (Vercel + Neon)

O sistema roda na Vercel (região São Paulo, `vercel.json`) com PostgreSQL no Neon (AWS São Paulo). Endereço atual: https://janela-cadastro.vercel.app

### Variáveis de ambiente

| Variável | Onde | Para quê |
|---|---|---|
| `DATABASE_URL` | Vercel e `.env.production.local` | String do Neon **com pooling** (host com `-pooler`, `sslmode=require`). Usada pelo app. |
| `DIRECT_URL` | só `.env.production.local` | String do Neon **sem pooling**. Usada pelo CLI do Prisma nas migrações. |
| `NEXT_PUBLIC_APP_URL` | Vercel | Endereço público, sem barra no final (monta o link dos convites). É fixada no build: ao mudar, faça Redeploy. |
| `ADMIN_NOME`, `ADMIN_USUARIO`, `ADMIN_EMAIL` (opcional), `ADMIN_SENHA` | só `.env.production.local` | Primeiro administrador, lidos apenas pelo seed. O login é pelo `ADMIN_USUARIO` (se vazio, gerado do e-mail). Depois do seed pode apagar `ADMIN_SENHA` do arquivo. |

O `.env.production.local` fica só na sua máquina (o `.gitignore` já o ignora). Nunca coloque connection strings ou senhas no Git.

### Como publicar

1. No Neon, crie o projeto (região São Paulo) e copie as duas strings em Connect (com e sem pooling).
2. Preencha o `.env.production.local` (modelo em `.env.example`) e rode `npm run db:deploy:prod` e `npm run db:seed:prod`.
3. Na Vercel, **Add New > Project**, importe o repositório, framework Next.js, e cadastre `DATABASE_URL` e `NEXT_PUBLIC_APP_URL` em Environment Variables. Clique em **Deploy**.
4. Cada push na `main` gera um novo deploy automaticamente.

### Migrações em produção

Depois de criar uma migração (`npm run db:migrate`) e fazer o push, aplique-a no Neon com `npm run db:deploy:prod`. O build da Vercel não roda migrações.

## Ambiente de demonstração

Existe uma cópia separada, com dados fictícios, para apresentar e treinar a equipe: projeto `janela-cadastro-demo` na Vercel + branch `demo` no Neon, com a faixa "Ambiente de demonstração · dados fictícios" no topo (`NEXT_PUBLIC_AMBIENTE=demo`). Como montar, repopular e quais são as proteções: [docs/ambiente-de-demonstracao.md](docs/ambiente-de-demonstracao.md).

## Estrutura

```
prisma/
  schema.prisma        modelo de dados (ficha, triagem, convite, consentimentos...)
  seed.ts              cria o administrador inicial
src/
  app/
    login/             tela e ações de login/logout
    triagem/           formulário público de triagem (sem login)
    cadastro/[token]/  ficha pelo link único (sem login)
    painel/            área restrita da equipe
  lib/
    dal.ts             verificação de login e permissões (Data Access Layer)
    sessao.ts          sessões no banco + cookie httpOnly
    senha.ts           hash de senha (scrypt)
    token.ts           tokens aleatórios (sessões e convites)
    prisma.ts          conexão com o banco
```

## Listas configuráveis (CRAS e UBS)

O administrador cadastra as opções em **Painel → Listas** (`/painel/listas`), que só o papel ADMIN acessa:

- **CRAS** e **UBS**: viram sugestões nos campos "CRAS de referência" e "UBS de referência" do cadastro. Quem preenche pode digitar outro valor, porque a lista pode estar incompleta; o banco guarda o texto.
- A antiga lista de **bairros da área de atendimento** saiu das telas na #46 (os dados ficam no banco): a ONG atende Taboão da Serra inteira, e a triagem mostra "Taboão da Serra · bairro" ou só a cidade, a partir do CEP.

Nada é apagado: use "Desativar" para tirar uma opção das sugestões (os cadastros antigos não mudam) e "Reativar" para devolvê-la. As listas começam vazias; não há seed.

## Segurança e LGPD

- Senhas com hash **scrypt**; sessões e convites guardam só o **hash** do token no banco.
- Sessão expira após 2 horas sem uso (limite de 8 horas desde o login); limite de tentativas de login; cabeçalhos de segurança e CSP; cookie `httpOnly`, `sameSite=lax` e `secure` em produção.
- Formulário público de triagem protegido sem captcha externo: campo-isca, limite de 5 envios por hora por IP (só o hash do IP é guardado) e validação no servidor.
- Papéis de acesso: **Administrador** e **Colaborador** (#40). Todos veem e registram as observações de vulnerabilidade (decisão da ONG em 27/11/2026); só o Administrador gerencia usuários, programas e listas, exporta, exclui e anonimiza.
- Login por **nome de usuário** (ex.: `elisangela.silva`); o e-mail do usuário é opcional (na transição, ainda serve para entrar).
- O campo **religião** da ficha em papel foi removido (dado sensível desnecessário, LGPD art. 5º, II e art. 6º, III).
- Consentimentos registrados com tipo, versão do termo e data: condicionalidades, dados sensíveis e **uso de imagem** (ECA + LGPD art. 14). Dados sensíveis e imagem podem ser revogados na ficha; os dados sensíveis também podem ser consentidos depois.
- Exclusão e anonimização de cadastro (direito do titular), só para o Admin.
- Exportação completa (CSV e backup ZIP), só para o Admin, por POST.
- Log de auditoria das ações da equipe.
- Páginas marcadas como `noindex` (não aparecem no Google).

## Status

Entregue (issues fechadas):

- [x] Modelo de dados, login, sessões e painel inicial
- [x] Gestão de usuários da equipe (#3)
- [x] Triagem de interessados (#4) e convite com link único (#5)
- [x] Formulário de cadastro em etapas (#6) e termos e consentimentos (#7)
- [x] Lista de cadastros com busca e filtros (#8)
- [x] Ficha do atendido e inscrição (#9)
- [x] Programas configuráveis pelo administrador, sem limite de vagas (#45)
- [x] Triagem a distância (formulário público), sem programa e com localização (#46)
- [x] Observações técnicas de vulnerabilidade (#10)
- [x] Exportação CSV (#12) e exportação completa com backup (#28)
- [x] Resumo para a Gerando Falcões (#13)
- [x] Listas configuráveis de CRAS e UBS (#14)
- [x] Política de privacidade (#15)

Em andamento ou pendente:

- [ ] Documentação e relatório (#16): a documentação técnica está em [`docs/`](docs/); falta o relatório acadêmico
- [x] Publicação na Vercel com Neon (#2)
- [ ] Subdomínio (#17) e validação com a ONG (#11)
- [ ] Dúvidas da ficha para a ONG confirmar (#1)
- [x] Selo "Sítio das Madres" na triagem, na ficha e na lista de cadastros, com filtro (#50)
- [ ] Trabalhos futuros: criticidade de vulnerabilidade (#19), importação da Gerando Falcões (#20), PDF da ficha (#21)

## Documentação

Veja a pasta [`docs/`](docs/README.md): [problema e solução](docs/problema-e-solucao.md), [arquitetura](docs/arquitetura.md), [modelo de dados](docs/modelo-de-dados.md), [segurança e LGPD](docs/seguranca-e-lgpd.md), [guia de uso](docs/guia-de-uso.md) e [decisões](docs/decisoes.md).
