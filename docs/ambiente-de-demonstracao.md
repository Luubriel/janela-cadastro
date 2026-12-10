# Ambiente de demonstração

Uma cópia separada do sistema, com **dados 100% fictícios**, para entender o sistema, apresentar à professora e treinar a equipe da ONG sem misturar nada com os cadastros reais.

| | Produção | Demonstração |
|---|---|---|
| Endereço | https://janela-cadastro.vercel.app | https://janela-cadastro-demo.vercel.app (ou o endereço que a Vercel mostrar) |
| Projeto na Vercel | `janela-cadastro` | `janela-cadastro-demo` (mesmo repositório, mesma branch `main`) |
| Banco (Neon) | branch `production` | branch `demo` (criada a partir da `production`) |
| Faixa no topo | não aparece | "Ambiente de demonstração · dados fictícios" |

Todo push na `main` publica nos **dois** projetos. Os dois usam o mesmo código; o que muda são as variáveis de ambiente e o banco.

## O que a demonstração contém

- 3 usuários, todos com a senha de `DEMO_SENHA` (entre com o **usuário**): `admin.demo` (Administrador, e-mail `admin.demo@exemplo.org`), `colaborador.demo` (Colaborador, e-mail `colaborador.demo@exemplo.org`) e `patricia.demo` (Colaboradora **sem e-mail**, para mostrar que ele é opcional).
- Listas de CRAS, UBS e bairros (a de bairros fica só no banco, fora das telas, desde a #46) e os 5 programas iniciais (SCFV, Decolagem, Famílias, Programa do Leite e 50+ desativado); ao repopular, programas criados à mão na demo são apagados e os 5 voltam ao nome original.
- 28 fichas de responsáveis + 13 crianças participantes (#44) + 1 cadastro anonimizado. SCFV: 10 famílias (3 com duas crianças); 11 crianças inscritas (5 ativas de manhã, 5 à tarde, 1 em lista de espera) e 2 ainda sem inscrição, para mostrar o botão "Inscrever no SCFV" (uma com 12 anos, para o aviso de faixa etária). Decolagem: 9 mulheres e 1 homem, que não vai para a Gerando Falcões (algumas já lançadas na Gerando Falcões, uma em lista de espera, uma desligada e uma possível duplicidade ainda sem inscrição). Famílias: 3. Programa do Leite: 5 (uma delas também mãe no SCFV; uma em lista de espera). 50+: 1 inscrição desligada. Os motivos da procura das crianças são fictícios.
- 22 triagens (#46) em todos os status, sem programa, por ordem de chegada: de Taboão da Serra (com bairro) e de fora (Embu das Artes e São Paulo, só a cidade), com todas as origens (site, rede social, placa, WhatsApp, indicação, presencial, outro), 7 enviadas pelo formulário público (algumas com "o que procura"), 9 com **cadastro concluído** (6 pelo link da ficha, 3 pelo modo entrevista) e aprovadas aguardando o cadastro com link válido, link expirado e sem link; uma pendente sem CEP com o bairro digitado "sitio das madres", para o selo **Sítio das Madres** (#50); consentimentos aceitos e recusados (inclusive sem autorização de imagem); observações técnicas; registros de auditoria coerentes.
- Todos os nomes têm sobrenome "Exemplo", CPFs são gerados (válidos, mas inventados), telefones são `(11) 90000-XXXX` e e-mails `@exemplo.org`.

## Como foi montado (uma vez)

1. **Neon:** no projeto `janela-cadastro`, Branches → Create branch, nome `demo`, a partir de `production`. Copie as duas connection strings da branch `demo`: com pooling (`DATABASE_URL`) e sem pooling (`DIRECT_URL`).
2. **Arquivo local `.env.demo.local`** (não é versionado; o modelo está no próprio arquivo): preencha `DATABASE_URL`, `DIRECT_URL`, `DEMO_SENHA`, `CONFIRMO_BANCO_DEMO=sim` e `HOST_PRODUCAO` (só o host do banco de produção).
3. `npm run db:deploy:demo` aplica as migrações e `npm run db:seed:demo` popula o banco de demonstração.
4. **Vercel:** Add New → Project → importar `Luubriel/janela-cadastro` com o nome `janela-cadastro-demo`. Variáveis, só em Production: `DATABASE_URL` (a da demo, com pooling), `NEXT_PUBLIC_APP_URL` (endereço do projeto de demo) e `NEXT_PUBLIC_AMBIENTE=demo`. Sem integração Prisma Postgres.

## Proteções contra acidente

Os dois scripts passam antes por `prisma/guarda-demo.mjs`, que **recusa** rodar se:

- `CONFIRMO_BANCO_DEMO` não for exatamente `sim`;
- `HOST_PRODUCAO` estiver vazio;
- o host de `DATABASE_URL` ou de `DIRECT_URL` for o de produção (compara o endpoint do Neon, com ou sem `-pooler`).

A guarda mostra só o host do banco, nunca a URL. O seed também recusa um banco que já tenha cadastros ou triagens.

## Repopular (voltar ao estado inicial)

Para apagar o que foi mexido durante uma apresentação e recriar os dados: coloque `DEMO_REPOPULAR=sim` no `.env.demo.local`, rode `npm run db:seed:demo` e depois tire a linha de novo. Isso apaga cadastros, triagens, convites, listas e logs **do banco de demo** e cria tudo de novo.

A branch `demo` herda o administrador real da produção. Por padrão ele é mantido. Para removê-lo da demonstração, use `DEMO_REMOVER_USUARIOS_REAIS=sim` na mesma execução.

Quando o código ganhar migrações novas, rode `npm run db:deploy:demo` (a Vercel não roda migrações).

## O que nunca fazer

- Nunca cadastrar dados reais na demonstração.
- Nunca colocar a connection string de produção no `.env.demo.local` nem no projeto `janela-cadastro-demo` da Vercel.
