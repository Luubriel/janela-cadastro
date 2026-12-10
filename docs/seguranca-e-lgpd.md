# Segurança e LGPD

## Dados tratados

| Tipo | Exemplos | Onde ficam |
|---|---|---|
| Dados pessoais | nome, nome social, CPF, NIS, RG, nascimento, telefone, e-mail, endereço, escolaridade, estado civil, ocupação | `pessoa` |
| Dados pessoais **sensíveis** (LGPD, art. 5º, II) | etnia, identidade de gênero, problema de saúde, deficiência, condição de saúde ou alergia das crianças | `pessoa` (só com consentimento, exceto a condição de saúde ou alergia das crianças) |
| Dados socioeconômicos | renda, benefícios, moradia, despesas, composição familiar | `pessoa`, `membro_familiar` |
| Dados de crianças e adolescentes | nome, nascimento, escola, série, turno da escola, turno desejado na ONG, NIS, imagem | `pessoa` da criança participante (ligada ao responsável) e `membro_familiar` |
| Motivo da procura (criança) | situações prioritárias do SCFV: violência, negligência, abuso ou exploração sexual, trabalho infantil, situação de rua, medida socioeducativa... | `pessoa.motivoProcura` da criança: **dado muito sensível** |
| Avaliação técnica | observações de vulnerabilidade sociofamiliar | `observacao_tecnica` |
| Dados da equipe | nome, nome de usuário, e-mail (opcional), hash da senha, papel | `usuario` |
| Registros de uso | log de ações | `log_auditoria` |

O campo **religião**, que existia na ficha em papel, não é coletado (veja [modelo-de-dados.md](modelo-de-dados.md)).

## Bases legais

- **Dados sensíveis**: **consentimento específico** (LGPD, art. 11, I). Na etapa 6 da ficha a pessoa escolhe "Aceito" ou "Não aceito". Se não aceitar, o servidor **não grava** etnia, gênero, saúde e deficiência (`cadastro-servidor.ts`), e o cadastro segue normalmente.
- **Condição de saúde ou alergia da criança** (#49, exceção decidida em 10/12/2026): é gravada, mostrada na ficha e impressa **mesmo sem** o consentimento de dados sensíveis do responsável, e a revogação **não** a apaga. Base legal: **proteção da vida e da segurança** da criança (LGPD, art. 11, II, "e") e melhor interesse (art. 14). O termo (`DADOS_SENSIVEIS`) e a política de privacidade explicam isso. Continua fora do CSV geral (só no backup, em `saude-criancas.csv`, com log próprio) e é apagada na anonimização.
- **Crianças e adolescentes**: tratamento no melhor interesse da criança, com consentimento de **pai, mãe ou responsável legal** (LGPD, art. 14). A ficha é do responsável (#44): é ele quem informa os dados das crianças na composição familiar e aceita os termos.
- **Motivo da procura** (criança participante): é o critério de prioridade do SCFV (Resolução CNAS nº 1/2013) e revela situações de violação de direitos, por isso é tratado como dado **muito sensível** de criança, no melhor interesse dela e só para a inclusão e o acompanhamento no serviço. Proteções: aparece **só** na ficha da criança e na edição da ficha do responsável, para a equipe logada; cada acesso grava `VER_MOTIVO_PROCURA` no log; não entra em `cadastros.csv` nem em nenhum CSV avulso (só no backup ZIP, em `motivos-procura.csv`, com log próprio); some na anonimização. A base legal exata (consentimento do responsável, art. 14 §1º, ou proteção da criança) e a lista oficial de situações ficam **a confirmar com a ONG** e na revisão jurídica.
- **Uso de imagem**: resposta **obrigatória** (Sim ou Não; autorizar é livre e não muda o atendimento) para fotos e vídeos (redes sociais, site, divulgação), com base no **ECA** e no art. 14 da LGPD. É dada **uma vez pelo responsável** e vale também para as crianças participantes da família (a lista mostra "Sem autorização de imagem" nas crianças conforme a do responsável). Pode ser **revogada** pela equipe na ficha do responsável (grava `revogadoEm`, sem apagar o histórico).
- **Revogar e conceder dados sensíveis depois do cadastro**: na seção "Consentimentos" da ficha do responsável, qualquer usuário logado (Administrador ou Colaborador) pode **revogar** o consentimento de dados sensíveis (grava `revogadoEm` e, na mesma transação, apaga etnia, identidade de gênero, problema de saúde, deficiência e os campos "qual") ou **registrar um novo consentimento** (nova linha em `consentimento`, com a versão atual do termo e o nome de quem aceitou). Vale sempre o consentimento **mais recente**: a edição da ficha (`editarCadastro`) só grava dados sensíveis se ele estiver aceito e não revogado, e confere isso de novo dentro da transação. O histórico completo (versão, data, quem aceitou, revogação) aparece na ficha.
- **Condicionalidades de atendimento**: termo de ciência (comparecer, participar dos grupos etc.), aceite obrigatório para concluir o cadastro.
- Cada aceite guarda **tipo, versão do termo, aceite/recusa, nome de quem aceitou e data/hora**. A versão atual está em `src/lib/termos.ts` (`VERSAO_TERMOS`); ao mudar qualquer texto, a versão deve ser aumentada.

## Minimização

- Coleta só o que a ficha da ONG pede, **sem religião**.
- Dados sensíveis só com consentimento; sem ele, ficam vazios (exceção: a condição de saúde ou alergia da criança, por segurança).
- E-mail e vários campos são opcionais.
- A exportação é só do ADMIN. As observações técnicas ficam em arquivo **separado** (`observacoes.csv`) com log próprio.
- O resumo para a Gerando Falcões traz só os campos listados em `src/lib/gerando-falcoes.ts`.
- Nenhuma página de dados é guardada em cache (Cache Components desligado).

## Papéis e o que cada um vê

Há dois papéis: **Administrador** (`ADMIN`) e **Colaborador** (`COLABORADOR`). Na visita de 27/11/2026 a ONG decidiu que não há distinção entre técnico e equipe: **todos os colaboradores veem e registram as observações técnicas** (#40). Os papéis antigos `TECNICO` e `EQUIPE` foram convertidos em `COLABORADOR`.

| Ação | Colaborador | Administrador |
|---|:-:|:-:|
| Triagem, convites, cadastros, inscrições | sim | sim |
| Resumo para a Gerando Falcões | sim | sim |
| Ver e registrar **observações técnicas** | sim | sim |
| Revogar ou registrar consentimento de **dados sensíveis** | sim | sim |
| Revogar autorização de uso de imagem | sim | sim |
| Trocar a própria senha | sim | sim |
| Exportar dados (CSV e backup ZIP, inclusive observações técnicas) | não | sim |
| Gerenciar usuários e redefinir a senha de outro usuário | não | sim |
| Anonimizar ou excluir um cadastro | não | sim |
| Gerenciar programas e listas (CRAS, UBS) | não | sim |

A checagem é feita **no servidor**, em cada página e ação (`exigirUsuario` e `podeVerObservacoes`); esconder o botão na tela não é a proteção. Os menus "Usuários", "Listas" e "Configurações" só aparecem para o administrador. Como as observações técnicas passaram a ser vistas por toda a equipe logada, a proteção delas é: login individual, leitura registrada no log (`VER_OBSERVACOES`), nenhuma edição depois de salva e exportação só pelo administrador, em arquivo separado.

## Senhas, sessões, convites

- **Senhas**: hash **scrypt** com sal aleatório; mínimo de 10 caracteres. A senha nunca é guardada nem registrada em log.
- **Tokens**: sessões e convites usam tokens aleatórios de 32 bytes. O banco guarda só o **hash SHA-256**; se o banco vazar, os links e sessões não podem ser reconstruídos.
- **Sessão**: expira após **2 horas sem uso** e nunca passa de **8 horas** desde o login (a expiração é renovada no máximo a cada 15 minutos; `dal.ts`). Cookie `httpOnly`, `sameSite=lax`, `secure` em produção. Trocar a senha encerra as outras sessões; redefinir a senha de um usuário (pelo administrador) encerra todas as dele.
- **Login por nome de usuário** (#40): a equipe entra com um **nome de usuário** (por exemplo `elisangela.silva`) e a senha, e não com o e-mail, para ninguém precisar informar o e-mail pessoal; o e-mail do usuário é opcional. Durante a transição, quem tem e-mail cadastrado ainda pode digitá-lo no campo "Usuário" (texto com "@" é tratado como e-mail), mas o certo é o nome de usuário, que aparece em "Minha conta" e no menu. Mensagem igual ("Usuário ou senha incorretos.") para usuário inexistente ou senha errada, e tempo de resposta parecido (hash falso), para não revelar quais usuários existem. Usuário desativado não entra.
- **Limite de tentativas**: as falhas de login ficam na tabela `tentativa_login` (hash SHA-256 do identificador normalizado, IP e data; funciona em serverless, sem memória local). Quando a conta existe, a chave é o **nome de usuário da conta**, mesmo que a pessoa tenha digitado o e-mail, para o limite não dobrar alternando os dois; quando não existe, é o texto digitado (a coluna ainda se chama `emailHash`, nome antigo). Com **5 falhas para a mesma conta** ou **20 do mesmo IP** nos últimos 15 minutos, o login fica bloqueado com a mensagem genérica "Muitas tentativas. Aguarde alguns minutos e tente de novo." (que não revela se o usuário existe; o hash falso mantém o tempo de resposta). Login bem-sucedido limpa as falhas daquela conta e registros com mais de 24h são apagados a cada login e a cada falha. O IP vem de `x-forwarded-for` (primeiro valor) ou `x-real-ip`. Efeito colateral aceito: alguém pode bloquear o login de uma conta por 15 minutos de propósito.
- **Senha redefinida pelo administrador**: como o sistema não envia e-mails, o administrador define uma senha temporária (mínimo 10 caracteres) para outro usuário; `Usuario.trocarSenha` fica `true` e `exigirUsuario` redireciona todo o painel para "Minha conta" até o usuário definir a própria senha. O administrador não usa isso na própria conta.
- **Convites de uso único**: valem **7 dias**; ao gerar um novo, os anteriores não usados perdem a validade; ao ser usado, o convite é marcado na mesma transação que cria o cadastro (duas pessoas não usam o mesmo link). Se a triagem deixa de ser "aprovada", o link pendente é invalidado. Link inválido, usado ou vencido mostra a mesma mensagem.

## Auditoria

Tabela `log_auditoria` (usuário, ação, entidade, id, data). Ações registradas no código:

| Ação | Quando |
|---|---|
| `LOGIN` | entrada no painel |
| `LOGIN_FALHOU` | usuário ou senha incorretos (sem o texto digitado; guarda só o usuário, quando ele existe) |
| `LOGIN_BLOQUEADO` | tentativa recusada pelo limite de tentativas |
| `REDEFINIR_SENHA` | administrador define senha temporária para outro usuário |
| `TROCAR_SENHA` | troca de senha |
| `CRIAR_USUARIO`, `REATIVAR_USUARIO`, `DESATIVAR_USUARIO` | gestão da equipe |
| `CRIAR_TRIAGEM`, `EDITAR_TRIAGEM`, `AVALIAR_TRIAGEM` | triagem pela equipe |
| `TRIAGEM_PELO_SITE` | triagem enviada pelo formulário público `/triagem` (sem usuário) |
| `GERAR_CONVITE` | novo link de convite |
| `CADASTRO_VIA_CONVITE` | ficha enviada pelo link (sem usuário) |
| `CRIAR_PESSOA`, `EDITAR_PESSOA` | cadastro ("Preencher cadastro agora", a partir da triagem) e edição pela equipe |
| `APROVAR_INSCRICAO`, `ALTERAR_INSCRICAO` | `APROVAR_INSCRICAO`: inscrição que nasce ativa ou sai da lista de espera. `ALTERAR_INSCRICAO`: inscrição direto na lista de espera, trocar turno, desligar, reativar, marcar Gerando Falcões |
| `REVOGAR_CONSENTIMENTO` | revogação do uso de imagem ou de dados sensíveis |
| `CONCEDER_CONSENTIMENTO` | novo consentimento de dados sensíveis registrado na ficha |
| `CPF_EM_CONFLITO` | ficha enviada pelo convite com CPF que já era de outro cadastro (o CPF é descartado da ficha) |
| `ANONIMIZAR_PESSOA`, `EXCLUIR_PESSOA` | direito do titular à eliminação; guardam só o id da pessoa |
| `CRIAR_OBSERVACAO` | nova observação técnica |
| `VER_OBSERVACOES` | abertura das observações (no máximo uma vez a cada 10 minutos por pessoa e usuário) |
| `VER_RESUMO_GF` | abertura do resumo da Gerando Falcões |
| `IMPRIMIR_FICHA`, `IMPRIMIR_FICHA_SIGILOSOS` | abertura da versão de impressão da ficha do responsável; a segunda quando a equipe marcou "Incluir informações sigilosas" (observações técnicas e motivo da procura) |
| `VER_MOTIVO_PROCURA` | abertura do motivo da procura de uma criança (ficha da criança ou edição da ficha do responsável) |
| `EXPORTAR` | download de CSV; a `entidade` é o arquivo: `cadastros`, `inscricoes`, `triagens`, `consentimentos`, `familia`, `observacoes` ou `backup` (o backup registra também `observacoes`, `motivos-procura`, `saude-criancas` e `dados-sensiveis`, que ele contém) |
| `CRIAR_OPCAO`, `ALTERAR_OPCAO` | listas de CRAS e UBS |

Limites atuais: o log não guarda o conteúdo alterado nem o IP; e não há tela para consultar o log (ele é lido direto no banco). O resumo de erros do servidor (`erro-log.ts`) guarda só tipo, código e mensagem curta, para não levar dados pessoais ao log da Vercel.

## Exclusão e anonimização (direito do titular)

Na ficha, só o ADMIN vê a seção **Excluir cadastro** (a página e a ação `excluirCadastro` checam o papel). Para confirmar, é preciso digitar o nome completo atual da pessoa. Tudo roda em uma transação.

- **Responsável e crianças**: anonimizar ou excluir o responsável faz o mesmo com as crianças participantes ligadas a ele (os dados delas foram informados por ele); o formulário de confirmação lista as crianças. Anonimizar ou excluir só uma criança tira também a linha dela da composição familiar do responsável.
- **Anonimizar**: `Pessoa` e `Inscricao` ficam para as estatísticas. O nome vira "Cadastro anonimizado" e ficam vazios nome social, CPF, NIS, RG, telefones, e-mail, CEP, logradouro, número, complemento, cidade de nascimento, gênero, etnia, ocupação, saúde, deficiência, UBS, CRAS, escola, série, turnos, motivo da procura, o vínculo com o responsável e textos livres. A data de nascimento vira 1º de janeiro do mesmo ano (mantém a faixa etária); bairro, cidade e UF ficam. Membros da família e observações técnicas são apagados e os consentimentos são marcados como revogados. `Pessoa.anonimizadaEm` registra a data.
- **Excluir definitivamente**: apaga a pessoa e, em cascata, inscrições, família, consentimentos e observações.
- Nas duas opções, `Convite.pessoaId` fica vazio e a **triagem de origem** (pelo convite ou por `Triagem.pessoaId`) também é anonimizada (nome, telefone, CEP, "o que procura" e observação), porque ela guardaria o nome e o telefone da pessoa; cidade, bairro e origem ficam para as estatísticas. Na exclusão definitiva, `Triagem.pessoaId` fica vazio.
- Cadastros anonimizados **não aparecem na busca** por nome ou CPF nem em `cadastros.csv`, `familia.csv`, `consentimentos.csv` e `observacoes.csv`; continuam na lista de cadastros e em `inscricoes.csv`, identificados como "Cadastro anonimizado", e não podem mais ser editados.
- O log guarda só `ANONIMIZAR_PESSOA` ou `EXCLUIR_PESSOA` e o id; os logs antigos já não tinham dados pessoais.

## Exportação completa e backup

Só o ADMIN exporta, em **Cadastros > Exportar dados**. A exportação é por **POST** (formulário), não por link: uma página externa não consegue fazer o administrador logado baixar os dados (auditoria S-12), e a rota ainda recusa quando o cabeçalho `Origin` é de outro site. A CSP (`form-action 'self'`) permite o envio, que é para o próprio site. A resposta usa `attachment` e `Cache-Control: no-store`.

| Arquivo | Conteúdo |
|---|---|
| `cadastros.csv` | ficha completa de cada responsável e uma linha por criança participante, com o responsável (sem anonimizadas e **sem nenhum dado sensível**: nem saúde, deficiência, etnia ou identidade de gênero, nem a saúde ou o motivo da procura das crianças) |
| `inscricoes.csv` | inscrições por programa e ano (inclui anonimizadas, para estatística) |
| `triagens.csv` | interessados da triagem: CEP, cidade, bairro, como conheceu a ONG, se veio pelo site, o que procura, status, quem avaliou e o cadastro gerado (sem programa) |
| `consentimentos.csv` | histórico completo: tipo, aceito, versão do termo, data, quem aceitou, revogado em |
| `familia.csv` | uma linha por familiar (sem renda; indica a criança participante) |
| `observacoes.csv` | observações técnicas, com autor e data |
| `motivos-procura.csv` | **só dentro do backup**: motivo da procura de cada criança participante |
| `saude-criancas.csv` | **só dentro do backup**: condição de saúde ou alergia de cada criança participante |
| `dados-sensiveis.csv` | **só dentro do backup**: saúde, deficiência, etnia e identidade de gênero de cada responsável |
| `backup-janela-AAAA-MM-DD.zip` | todos os arquivos acima em um ZIP só (sem compressão, gerado por `src/lib/zip.ts`, sem dependência externa) |

Como o ZIP é montado na memória do servidor, ele serve ao tamanho de dados de uma ONG. Se o volume crescer muito, vale trocar por um backup do próprio Neon. O plano de continuidade (quem guarda os backups e as contas) é a issue #31.

## CSV com proteção contra injection

Planilhas interpretam textos que começam com `=`, `+`, `-` ou `@` como **fórmula**. Em `src/lib/csv.ts`, valores de texto que começam com esses caracteres (ou tabulação/retorno) recebem um apóstrofo à frente. O arquivo usa UTF-8 com BOM, separador `;` e aspas escapadas, para abrir corretamente no Excel em português. Vale para todos os arquivos da exportação.

## Cabeçalhos de segurança (CSP)

`next.config.ts` envia em todas as rotas: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` e `Permissions-Policy` restritiva; `X-Powered-By` está desligado. A CSP libera só o próprio site e, em `connect-src`, `https://viacep.com.br` (consulta de CEP pelo navegador); também fecha `object-src`, `frame-ancestors` e `form-action`. É **sem nonce**, então `script-src` tem `'unsafe-inline'` (o Next injeta scripts de hidratação): é a única concessão, aceita para não renderizar todas as páginas a cada requisição.

## Regras de negócio que protegem os dados

- **Faixa etária do SCFV**: crianças de 6 anos a 11 anos e 11 meses. O formulário e a ficha só **avisam**; a inscrição não é bloqueada, porque a ONG aceita exceções (resposta de 27/11/2026, #45).
- **Duplicidade**: na hora de inscrever (junto do formulário de inscrição), a ficha mostra o alerta "Possível cadastro duplicado" (mesmo nome, sem acentos e maiúsculas, e mesma data de nascimento). Só informa, não bloqueia. O CPF é único no banco.
- **CPF no convite**: a rota pública nunca confirma que um CPF já existe (S-10); o CPF em conflito é descartado da ficha, o fato vai ao log e a ficha avisa a equipe.
- **Busca sem CPF na URL**: o termo da busca por nome ou CPF vai por Server Action e fica num cookie `httpOnly` de 10 minutos, não na URL, no histórico do navegador nem nos logs de acesso (S-13).
- **Geração de convite**: transação com trava por triagem, então nunca sobram dois links válidos.
- **Um cadastro por triagem** (#46): `triagem.pessoaId` é único; "Preencher cadastro agora" usa a mesma trava por triagem e grava com a condição `pessoaId IS NULL`, e o convite, ao ser usado, também só liga o cadastro se a triagem ainda não tiver um (senão o envio é recusado como link inválido). Preencher agora invalida o link pendente.
- **Formulário público de triagem** (`/triagem`, #46): sem captcha externo (evita mandar dados a terceiros e abrir a CSP). Campo-isca escondido (se vier preenchido, a resposta é de sucesso e nada é gravado), **5 envios por hora por IP** na tabela `envio_triagem_publica` (só o **hash** SHA-256 do IP; registros apagados depois de 24 h) e validação Zod no servidor. Só cria triagem **pendente**: a ficha completa nunca é pública. A tela final não revela nada sobre outras triagens.

## Outras proteções

- **noindex**: o layout raiz define `robots: { index: false, follow: false }`, então as páginas não aparecem em buscadores.
- **Validação no servidor** com Zod nas ações de dados (alguns ids simples ainda são lidos sem Zod, mas sempre vão parametrizados ao Prisma); consultas ao banco parametrizadas (inclusive a busca com `unaccent`).
- **Concorrência**: ativação com a condição de status no próprio `UPDATE` (dois cliques não ativam duas vezes); convite e cadastro a partir da triagem com trava de transação; CPF duplicado e inscrição repetida (pessoa, programa e ano) tratados também por índice único.
- **Política de privacidade** pública em `/privacidade` (versão `2026-12-v2`, de 03/12/2026, que inclui a triagem pelo formulário público), em linguagem simples, com os operadores (Vercel, Neon, ViaCEP), onde os dados ficam e os direitos do titular.

## Operadores e onde os dados ficam

| Operador | Papel | Localização | Dados |
|---|---|---|---|
| **Vercel** | Hospedagem do sistema; logs técnicos de acesso | Função na região de São Paulo (`gru1`); empresa dos EUA | Todas as requisições ao sistema |
| **Neon** | Banco de dados PostgreSQL | AWS São Paulo; empresa dos EUA | Todos os dados do sistema |
| **ViaCEP** | Consulta de CEP, feita pelo **navegador** da pessoa | Serviço público brasileiro | Apenas o CEP digitado |

Mesmo com a região em São Paulo, Vercel e Neon são empresas estrangeiras e podem tratar dados fora do Brasil (LGPD, art. 33); isso está dito na política. A titularidade das contas (Vercel, Neon, GitHub) e a conferência dos termos de tratamento de dados desses serviços ficam para o plano de continuidade (issue #31).

## Prazo de guarda e contato do titular (#42)

- **Prazo de guarda**: **10 anos depois do desligamento**, conforme informado pela ONG (resposta da visita de 27/11/2026). Vale também para as fichas em papel. Durante esse prazo, um pedido de exclusão pode ser atendido por **anonimização** (a função que já existe no painel), porque a guarda é obrigatória; a política explica isso em linguagem simples. A limpeza automática depois do prazo ainda não existe: hoje o administrador anonimiza ou exclui pelo painel.
- **Contato do controlador** para pedidos dos titulares, publicado na política (seção 8): e-mail janelaparaofuturo@janelaparaofuturo.org.br e telefone/WhatsApp (11) 96760-0745 (contato da instituição enviado em 03/12/2026).
- Política na versão `2026-12-v6`, de 10/12/2026 (`VERSAO_POLITICA` e `DATA_POLITICA` em `src/lib/termos.ts`).

## Pendências que dependem da ONG

- **Condicionalidades**: o termo vale igual para todos os programas (resposta da ONG em 27/11/2026).
- **Motivo da procura**: a lista atual é **provisória** (Resolução CNAS nº 1/2013); a ONG vai enviar a dela. Confirmar também a base legal e quem da equipe precisa ver essa informação.
- **Revisão jurídica** dos termos e da política antes do uso real (o texto foi escrito pelo projeto, não por advogado).
- **Responsável pelos dados** (controlador/encarregado) a definir pela ONG.
- **Publicação**: o sistema já está no ar com HTTPS (https://janela-cadastro.vercel.app). Antes de usar dados reais, confirmar que o administrador de produção usa uma senha própria e forte (e não a de exemplo do `.env.example`).
- **Prazo de guarda da triagem**: dados de quem foi recusado, ficou fora da área ou nunca respondeu (inclusive as triagens enviadas pelo site) não têm prazo definido (definir com a ONG, por exemplo 12 meses, e incluir a limpeza).
- **Pedidos de exclusão ou correção**: a edição e a exclusão/anonimização existem no painel (só ADMIN). Falta a ONG definir quem recebe e responde aos pedidos dos titulares, e em quanto tempo. Para a **cópia dos dados** do titular (art. 18, II), o ADMIN usa a exportação e entrega só as linhas daquela pessoa.

## Impressão da ficha

A ficha impressa (#21) é uma cópia fora do sistema: não tem senha nem registro de quem lê. Por isso:

- Por padrão ela **não** leva as observações técnicas nem o motivo da procura. Para incluí-los, a equipe marca "Incluir informações sigilosas" na tela de impressão, que mostra um aviso de cuidado com o papel; a folha sai com a faixa "Contém informações sigilosas".
- Cada abertura da versão de impressão grava `IMPRIMIR_FICHA` ou, com os dados sigilosos, `IMPRIMIR_FICHA_SIGILOSOS` (a ação diferente é a indicação, porque o log não tem campo de detalhe).
- Dados sensíveis (saúde, deficiência, gênero, etnia) do responsável só aparecem com o consentimento vigente, como na tela. A condição de saúde ou alergia da criança sai sempre.
- A ficha em branco não tem dados pessoais. Depois de digitada no sistema, a ficha em papel preenchida deve ser guardada em local trancado ou destruída, conforme o prazo de guarda.
