# Cadastro · Janela para o Futuro

Sistema de cadastro próprio da **Associação Janela para o Futuro** (Taboão da Serra/SP), desenvolvido como Projeto de Extensão do curso de ADS da UniFECAF.

## Problema

- O cadastro dos programas **Famílias** e **50+** é feito em fichas de papel.
- Os dados das mulheres ficam apenas no sistema da **Gerando Falcões**, parceira da ONG. Se a parceria terminar, a ONG perde essas informações.

## Solução

Um cadastro único, que é a fonte oficial dos dados da ONG:

1. **Interesse:** a pessoa entra em contato (site, WhatsApp, indicação).
2. **Triagem:** a equipe verifica se a pessoa mora na área atendida.
3. **Convite:** se aprovada, o painel gera um link único e com validade, enviado por WhatsApp.
4. **Cadastro:** a pessoa preenche a ficha digital (baseada na ficha em papel da ONG).
5. **Painel:** a equipe revisa, controla vagas, registra observações técnicas e exporta os dados.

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

Acesse `http://localhost:3000/login` com o `ADMIN_EMAIL` e a `ADMIN_SENHA` do `.env`.

## Scripts úteis

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run db:dev` | PostgreSQL local para desenvolvimento |
| `npm run db:migrate` | Cria/aplica migrações após mudar `prisma/schema.prisma` |
| `npm run db:deploy` | Aplica migrações em produção |
| `npm run db:seed` | Cria o primeiro administrador |
| `npm run db:studio` | Interface visual para ver os dados do banco |

## Estrutura

```
prisma/
  schema.prisma        modelo de dados (ficha, triagem, convite, consentimentos...)
  seed.ts              cria o administrador inicial
src/
  app/
    login/             tela e ações de login/logout
    painel/            área restrita da equipe
  lib/
    dal.ts             verificação de login e permissões (Data Access Layer)
    sessao.ts          sessões no banco + cookie httpOnly
    senha.ts           hash de senha (scrypt)
    token.ts           tokens aleatórios (sessões e convites)
    prisma.ts          conexão com o banco
```

## Listas configuráveis (CRAS, UBS e bairros)

O administrador cadastra as opções em **Painel → Listas** (`/painel/listas`), que só o papel ADMIN acessa:

- **CRAS** e **UBS**: viram sugestões nos campos "CRAS de referência" e "UBS de referência" do cadastro. Quem preenche pode digitar outro valor, porque a lista pode estar incompleta; o banco guarda o texto.
- **Bairros da área de atendimento**: viram sugestões no campo bairro da triagem, e cada interessado ganha o selo "Bairro na área atendida" ou "Bairro fora da lista" (comparação sem acentos e sem diferenciar maiúsculas). É só um apoio à decisão da equipe.

Nada é apagado: use "Desativar" para tirar uma opção das sugestões (os cadastros antigos não mudam) e "Reativar" para devolvê-la. As listas começam vazias; não há seed.

## Segurança e LGPD

- Senhas com hash **scrypt**; sessões e convites guardam só o **hash** do token no banco.
- Sessão expira em 8 horas; cookie `httpOnly`, `sameSite=lax` e `secure` em produção.
- Papéis de acesso: **Admin**, **Técnico** e **Equipe**. As observações de vulnerabilidade só aparecem para Técnico e Admin.
- O campo **religião** da ficha em papel foi removido (dado sensível desnecessário, LGPD art. 5º, II e art. 6º, III).
- Consentimentos registrados com tipo, versão do termo e data: condicionalidades, dados sensíveis e **uso de imagem** (ECA + LGPD art. 14).
- Log de auditoria das ações da equipe.
- Páginas marcadas como `noindex` (não aparecem no Google).

## Status

- [x] Modelo de dados
- [x] Login, sessões e painel inicial
- [ ] Triagem e geração de convites
- [ ] Formulário de cadastro em etapas
- [ ] Lista de cadastros, ficha e controle de vagas
- [ ] Exportação CSV
- [ ] Deploy (Vercel + Neon)
