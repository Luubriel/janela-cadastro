# Segurança e LGPD

## Dados tratados

| Tipo | Exemplos | Onde ficam |
|---|---|---|
| Dados pessoais | nome, nome social, CPF, RG, nascimento, telefone, e-mail, endereço, escolaridade, estado civil, ocupação | `pessoa` |
| Dados pessoais **sensíveis** (LGPD, art. 5º, II) | etnia, identidade de gênero, problema de saúde, deficiência | `pessoa` (só com consentimento) |
| Dados socioeconômicos | renda, benefícios, moradia, despesas, composição familiar | `pessoa`, `membro_familiar` |
| Dados de crianças e adolescentes | nascimento, escola, série, imagem | `pessoa` (programa Famílias) |
| Avaliação técnica | observações de vulnerabilidade sociofamiliar | `observacao_tecnica` |
| Dados da equipe | nome, e-mail, hash da senha, papel | `usuario` |
| Registros de uso | log de ações | `log_auditoria` |

O campo **religião**, que existia na ficha em papel, não é coletado (veja [modelo-de-dados.md](modelo-de-dados.md)).

## Bases legais

- **Dados sensíveis**: **consentimento específico** (LGPD, art. 11, I). Na etapa 6 da ficha a pessoa escolhe "Aceito" ou "Não aceito". Se não aceitar, o servidor **não grava** etnia, gênero, saúde e deficiência (`cadastro-servidor.ts`), e o cadastro segue normalmente.
- **Crianças e adolescentes**: tratamento no melhor interesse da criança, com consentimento de **pai, mãe ou responsável legal** (LGPD, art. 14). No programa Famílias o texto é adaptado e o campo pede o nome do responsável.
- **Uso de imagem**: autorização **opcional** para fotos e vídeos (redes sociais, site, divulgação), com base no **ECA** e no art. 14 da LGPD. Pode ser **revogada** pela equipe na ficha (grava `revogadoEm`, sem apagar o histórico).
- **Condicionalidades de atendimento**: termo de ciência (comparecer, participar dos grupos etc.), aceite obrigatório para concluir o cadastro.
- Cada aceite guarda **tipo, versão do termo, aceite/recusa, nome de quem aceitou e data/hora**. A versão atual está em `src/lib/termos.ts` (`VERSAO_TERMOS`); ao mudar qualquer texto, a versão deve ser aumentada.

## Minimização

- Coleta só o que a ficha da ONG pede, **sem religião**.
- Dados sensíveis só com consentimento; sem ele, ficam vazios.
- E-mail e vários campos são opcionais.
- Exportação de CSV **não inclui** observações técnicas.
- O resumo para a Gerando Falcões traz só os campos listados em `src/lib/gerando-falcoes.ts`.
- Nenhuma página de dados é guardada em cache (Cache Components desligado).

## Papéis e o que cada um vê

| Ação | EQUIPE | TECNICO | ADMIN |
|---|:-:|:-:|:-:|
| Triagem, convites, cadastros, inscrições, vagas | sim | sim | sim |
| Resumo para a Gerando Falcões | sim | sim | sim |
| Ver e registrar **observações técnicas** | não | sim | sim |
| Exportar CSV | não | não | sim |
| Gerenciar usuários e redefinir a senha de outro usuário | não | não | sim |
| Anonimizar ou excluir um cadastro | não | não | sim |
| Gerenciar listas (CRAS, UBS, bairros) | não | não | sim |
| Trocar a própria senha | sim | sim | sim |

A checagem é feita **no servidor**, em cada página e ação (`exigirUsuario` e `podeVerObservacoes`); esconder o botão na tela não é a proteção. O menu "Usuários" e "Listas" só aparece para o administrador.

## Senhas, sessões, convites

- **Senhas**: hash **scrypt** com sal aleatório; mínimo de 10 caracteres. A senha nunca é guardada nem registrada em log.
- **Tokens**: sessões e convites usam tokens aleatórios de 32 bytes. O banco guarda só o **hash SHA-256**; se o banco vazar, os links e sessões não podem ser reconstruídos.
- **Sessão**: 8 horas, cookie `httpOnly`, `sameSite=lax`, `secure` em produção. Trocar a senha encerra as outras sessões; redefinir a senha de um usuário (pelo administrador) encerra todas as dele.
- **Login**: mensagem igual para e-mail ou senha errados, e tempo de resposta parecido, para não revelar quais e-mails existem. Usuário desativado não entra.
- **Limite de tentativas**: as falhas de login ficam na tabela `tentativa_login` (hash SHA-256 do e-mail normalizado, IP e data; funciona em serverless, sem memória local). Com **5 falhas para o mesmo e-mail** ou **20 do mesmo IP** nos últimos 15 minutos, o login fica bloqueado com a mensagem genérica "Muitas tentativas. Aguarde alguns minutos e tente de novo." (que não revela se o e-mail existe; o hash falso mantém o tempo de resposta). Login bem-sucedido limpa as falhas daquele e-mail e registros com mais de 24h são apagados a cada login e a cada falha. O IP vem de `x-forwarded-for` (primeiro valor) ou `x-real-ip`. Efeito colateral aceito: alguém pode bloquear o login de um e-mail por 15 minutos de propósito.
- **Senha redefinida pelo administrador**: como o sistema não envia e-mails, o administrador define uma senha temporária (mínimo 10 caracteres) para outro usuário; `Usuario.trocarSenha` fica `true` e `exigirUsuario` redireciona todo o painel para "Minha conta" até o usuário definir a própria senha. O administrador não usa isso na própria conta.
- **Convites de uso único**: valem **7 dias**; ao gerar um novo, os anteriores não usados perdem a validade; ao ser usado, o convite é marcado na mesma transação que cria o cadastro (duas pessoas não usam o mesmo link). Se a triagem deixa de ser "aprovada", o link pendente é invalidado. Link inválido, usado ou vencido mostra a mesma mensagem.

## Auditoria

Tabela `log_auditoria` (usuário, ação, entidade, id, data). Ações registradas no código:

| Ação | Quando |
|---|---|
| `LOGIN` | entrada no painel |
| `LOGIN_FALHOU` | senha ou e-mail incorretos (sem o e-mail digitado; guarda só o usuário, quando ele existe) |
| `LOGIN_BLOQUEADO` | tentativa recusada pelo limite de tentativas |
| `REDEFINIR_SENHA` | administrador define senha temporária para outro usuário |
| `TROCAR_SENHA` | troca de senha |
| `CRIAR_USUARIO`, `REATIVAR_USUARIO`, `DESATIVAR_USUARIO` | gestão da equipe |
| `CRIAR_TRIAGEM`, `EDITAR_TRIAGEM`, `AVALIAR_TRIAGEM` | triagem |
| `GERAR_CONVITE` | novo link de convite |
| `CADASTRO_VIA_CONVITE` | ficha enviada pelo link (sem usuário) |
| `CRIAR_PESSOA`, `EDITAR_PESSOA` | cadastro e edição pela equipe |
| `APROVAR_INSCRICAO`, `ALTERAR_INSCRICAO` | aprovar, lista de espera, trocar turno, desligar, reativar, nova inscrição, marcar Gerando Falcões |
| `REVOGAR_CONSENTIMENTO` | revogação do uso de imagem |
| `ANONIMIZAR_PESSOA`, `EXCLUIR_PESSOA` | direito do titular à eliminação; guardam só o id da pessoa |
| `CRIAR_OBSERVACAO` | nova observação técnica |
| `VER_OBSERVACOES` | abertura das observações (no máximo uma vez a cada 10 minutos por pessoa e usuário) |
| `VER_RESUMO_GF` | abertura do resumo da Gerando Falcões |
| `EXPORTAR` | download de CSV (`cadastros` ou `inscricoes`) |
| `CRIAR_OPCAO`, `ALTERAR_OPCAO` | listas de CRAS, UBS e bairros |

Limites atuais: o log não guarda o conteúdo alterado nem o IP; e não há tela para consultar o log (ele é lido direto no banco).

## Exclusão e anonimização (direito do titular)

Na ficha, só o ADMIN vê a seção **Excluir cadastro** (a página e a ação `excluirCadastro` checam o papel). Para confirmar, é preciso digitar o nome completo atual da pessoa. Tudo roda em uma transação.

- **Anonimizar**: `Pessoa` e `Inscricao` ficam para as estatísticas. O nome vira "Cadastro anonimizado" e ficam vazios nome social, CPF, RG, telefones, e-mail, CEP, logradouro, número, complemento, cidade de nascimento, gênero, etnia, ocupação, saúde, deficiência, UBS, CRAS, escola, série e textos livres. A data de nascimento vira 1º de janeiro do mesmo ano (mantém a faixa etária); bairro, cidade e UF ficam. Membros da família e observações técnicas são apagados e os consentimentos são marcados como revogados. `Pessoa.anonimizadaEm` registra a data.
- **Excluir definitivamente**: apaga a pessoa e, em cascata, inscrições, família, consentimentos e observações.
- Nas duas opções, `Convite.pessoaId` fica vazio e a **triagem de origem** do convite também é anonimizada (nome, telefone, CEP e observação), porque ela guardaria o nome e o telefone da pessoa.
- Cadastros anonimizados **não aparecem na busca** por nome ou CPF nem em `cadastros.csv`; continuam na lista de cadastros e em `inscricoes.csv`, identificados como "Cadastro anonimizado", e não podem mais ser editados.
- O log guarda só `ANONIMIZAR_PESSOA` ou `EXCLUIR_PESSOA` e o id; os logs antigos já não tinham dados pessoais.

## CSV com proteção contra injection

Planilhas interpretam textos que começam com `=`, `+`, `-` ou `@` como **fórmula**. Em `src/lib/csv.ts`, valores de texto que começam com esses caracteres (ou tabulação/retorno) recebem um apóstrofo à frente. O arquivo usa UTF-8 com BOM, separador `;` e aspas escapadas, para abrir corretamente no Excel em português. A exportação é só do ADMIN, registra `EXPORTAR` e usa `Cache-Control: no-store`.

## Outras proteções

- **noindex**: o layout raiz define `robots: { index: false, follow: false }`, então as páginas não aparecem em buscadores.
- **Validação no servidor** com Zod em todas as ações; consultas ao banco parametrizadas (inclusive a busca com `unaccent`).
- **Concorrência**: vagas protegidas por trava de transação; CPF duplicado tratado também pelo índice único.
- **Política de privacidade** pública em `/privacidade` (versão `2026-11-v2`, de 26/11/2026), em linguagem simples, com os direitos do titular.

## Pendências que dependem da ONG

- **Prazo de guarda** dos dados: confirmar (prestação de contas, exigências de parceiros) e preencher na política de privacidade.
- **Contato oficial** para pedidos dos titulares (e-mail ou telefone), também na política.
- **Condicionalidades 3 e 4** (grupo de responsáveis e rede regular de ensino): podem valer só para o programa Famílias; aguardando resposta (issue #1).
- **Revisão jurídica** dos termos e da política antes do uso real (o texto foi escrito pelo projeto, não por advogado).
- **Responsável pelos dados** (controlador/encarregado) a definir pela ONG.
- **Publicação**: só deve ir ao ar com HTTPS e com as variáveis de ambiente seguras (issue #2).
- **Pedidos de exclusão ou correção**: a edição e a exclusão/anonimização existem no painel (só ADMIN). Falta a ONG definir quem recebe e responde aos pedidos dos titulares, e em quanto tempo.
