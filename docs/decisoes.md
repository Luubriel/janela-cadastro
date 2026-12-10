# Registro de decisões

Formato simples: **contexto**, **decisão**, **consequências**.

## 1. PostgreSQL em vez de MySQL

- **Contexto**: MySQL era a alternativa mais conhecida, mas a hospedagem gratuita planejada (Neon) é PostgreSQL, e o modelo usa listas e busca sem acento.
- **Decisão**: usar **PostgreSQL** com Prisma.
- **Consequências**: arrays nativos (rede de apoio, benefícios, instalações), extensão `unaccent` na busca por nome, restrições únicas e travas de transação (`pg_advisory_xact_lock`) para os convites. Hospedagem gratuita viável. Quem só conhece MySQL precisa de um pequeno aprendizado.

## 2. Login próprio, sem biblioteca de autenticação

- **Contexto**: o sistema tem poucos usuários internos (a equipe), sem login social e sem cadastro público de contas. Bibliotecas de autenticação trazem muito mais do que o necessário.
- **Decisão**: implementar login próprio: senha com **scrypt**, sessão no banco com **hash do token**, duração de 8 h, papéis (hoje `ADMIN` e `COLABORADOR`, veja a decisão 14), e uma camada única de verificação (`dal.ts`).
- **Consequências**: poucas dependências e comportamento fácil de explicar e auditar. Em troca, a manutenção da segurança é nossa: não há recuperação de senha por e-mail nem autenticação em dois fatores (a troca de senha é feita pelo administrador, que define uma senha temporária, ou na própria conta). O limite de tentativas de login existe e é guardado no banco (veja [seguranca-e-lgpd.md](seguranca-e-lgpd.md)).

## 3. Cache Components desligado

- **Contexto**: o Next.js 16 oferece Cache Components, que guarda partes das páginas. O sistema é um painel com dados pessoais e deve sempre mostrar o estado atual do banco.
- **Decisão**: manter desligado (`next.config.ts`); as páginas são geradas a cada acesso.
- **Consequências**: nenhum dado de atendido fica em cache do servidor ou do navegador, e as contagens mostradas são sempre atuais. Perde-se um pouco de desempenho, irrelevante para o volume da ONG.

## 4. Convite em vez de formulário público

- **Contexto**: um formulário aberto na internet receberia cadastros de pessoas fora da área, duplicados e spam, e exporia dados sensíveis a abuso. A ONG precisa antes do **estudo de território**.
- **Decisão**: o formulário só abre por **link único**, gerado após a triagem aprovada, enviado pelo WhatsApp, válido por 7 dias e de uso único.
- **Consequências**: a ONG controla quem se cadastra. A pessoa não precisa de conta. Há uma etapa a mais para a equipe (triagem).
- **Atualização (#46)**: o formulário curto de **interesse** passou a ser público (`/triagem`), mas só cria uma triagem pendente; a **ficha** continua só por link único ou pelo modo entrevista, depois da triagem aprovada. Ver a decisão 13.

## 5. Ficha baseada no papel, com remoção da religião

- **Contexto**: a ficha em papel é o que a equipe conhece, e o sistema deve ser fiel a ela. Porém, ela pergunta a **religião**, dado sensível sem necessidade para o atendimento.
- **Decisão**: reproduzir a ficha em 6 etapas, **sem o campo religião**, e tratar saúde, deficiência, etnia e gênero só com **consentimento** específico.
- **Consequências**: menos risco com a LGPD (necessidade e minimização). Algumas dúvidas sobre a ficha seguem com a ONG (issue #1) e estão marcadas no código como pendentes.

## 6. Um commit por issue, Conventional Commits e board no GitHub Projects

- **Contexto**: projeto individual com prazo e avaliação acadêmica; é preciso mostrar o andamento e manter o histórico legível.
- **Decisão**: cada funcionalidade vira uma **issue**, organizada em um board do **GitHub Projects**; cada issue fecha com **um commit** no padrão **Conventional Commits** (`feat:`, `docs:`, `chore:`...), citando a issue.
- **Consequências**: o histórico (`git log`) conta a evolução do sistema e liga código a tarefas. O custo é a disciplina de manter commits pequenos e o board atualizado.

## 7. Uso de IA com coautoria declarada

- **Contexto**: o projeto foi desenvolvido com apoio do **Claude** (Anthropic). Esconder isso seria desonesto com a instituição e com a ONG.
- **Decisão**: declarar o uso de IA e registrar a coautoria nos commits (linha `Co-Authored-By`). Toda decisão e todo código são revisados pelo autor.
- **Consequências**: transparência para a UniFECAF e para a ONG. O autor continua responsável pelo resultado final, inclusive por revisar a política de privacidade e os termos antes do uso real.

## 8. Datas digitadas como dd/mm/aaaa, sem calendário

- **Contexto**: o seletor de data nativo (`type="date"`) varia entre celulares e obriga a voltar mês a mês para chegar ao ano de nascimento de uma criança. Foi feito um protótipo com calendário e outro só com máscara; a escolha foi a máscara.
- **Decisão**: componente `CampoData` (texto com máscara `dd/mm/aaaa`, teclado numérico, validação na hora e idade calculada). Internamente o valor continua em ISO (`aaaa-mm-dd`), então servidor e banco não mudaram. Sem dependência nova.
- **Consequências**: digitar é rápido e funciona igual em qualquer aparelho; quem prefere calendário não tem. O botão **Hoje** existe só no lançamento da Gerando Falcões.

## 9. Remoção da pergunta "Vínculos familiares" (a rede de apoio fica)

- **Contexto**: a ONG pediu para retirar a pergunta, porque ela gerava respostas enganosas: era uma classificação subjetiva (bom, fragilizado ou rompido), respondida em poucos segundos e na frente da família, sem a equipe ter como confirmar. A **rede de apoio** (quem ajuda a família) já cobre a informação útil.
- **Decisão**: remover a pergunta do formulário, da ficha, da revisão e da exportação CSV, e apagar a coluna `vinculosFamiliares` da tabela `pessoa` (e o tipo `VinculosFamiliares`) por migração (`remove_vinculos_familiares`).
- **Consequências**: a migração apaga os valores já gravados, sem volta; quando foi aplicada, a produção não tinha cadastros reais, e o ambiente de demonstração tinha só dados fictícios. A avaliação de fragilidade de vínculos, se for necessária, fica nas observações técnicas (texto livre; desde a #40, visíveis para toda a equipe logada).

## 10. Ajustes da ficha confirmados pela ONG (CEP, renda e despesas, período escolar)

- **Contexto**: em 26/11/2026 a coordenação da ONG respondeu por áudio às dúvidas da ficha (issue #1): o CEP é prioridade "para saber de onde a pessoa vem"; o "incluir renda" do transporte era o **gasto mensal**, e as despesas mensais já englobam o transporte, então ela sugeriu mostrar **renda mensal e despesas lado a lado**; em Famílias a ficha é da criança e pode ter escola, série e turno.
- **Decisão**:
  - **CEP obrigatório** no convite, no modo entrevista e na edição (e-mail continua opcional). A busca no ViaCEP continua; se o serviço falhar ou o CEP não existir, a pessoa digita o endereço à mão. Numa ficha antiga sem CEP, a edição pede o CEP e leva direto ao campo (não bloqueia a correção de outro campo antes disso, mas o CEP precisa ser preenchido para salvar).
  - **Renda e despesas lado a lado** na etapa 3 (um embaixo do outro no celular), com a ajuda "inclua aluguel, contas, alimentação e transporte". O campo **gasto com transporte** foi removido (formulário, ficha, revisão, exportação e banco). "Meio de transporte" (a lista) continua. A migração é feita em duas partes: \`periodo_escolar\` (aditiva) e \`remove_gasto_transporte\` (destrutiva), para poder publicar sem janela de erro (primeiro a coluna nova, depois o código, por fim a remoção).
  - **Famílias**: rótulos "Escola onde a criança estuda" e "Série/ano" (opcionais) e novo campo **"Período em que a criança estuda"** (Manhã, Tarde, Integral, Não estuda), guardado como enum \`PeriodoEscolar\` em \`pessoa.periodoEscolar\` (e não texto livre) para permitir filtros e a dica sem ambiguidade. Aparece na ficha e no CSV e, ao aprovar a inscrição, vira uma **dica** ("estuda de manhã: sugerir o turno da tarde"). O turno nunca é escolhido automaticamente.
- **Ainda a confirmar com a ONG**: se "renda mensal" é a da própria pessoa ou a renda familiar total (por ora, continua a renda familiar total, com a soma sugerida das rendas da família) e se escola e série serão obrigatórias em Famílias (por ora, opcionais).
- **Consequências**: a migração de remoção apaga os valores já gravados de gasto com transporte, sem volta; a produção ainda não tinha cadastros reais e a demonstração tem só dados fictícios.

## 11. Programas configuráveis, sem limite de vagas (exceção fixa: SCFV)

- **Contexto**: na visita de 27/11/2026 a ONG disse que quer criar novos programas e que **não precisa de limite de vagas**. Em 03/12 o autor revisou a proposta: os programas são abertos ("será algo aberto para o usuário inserir mais"), sem regras por programa, com uma exceção fixa, o **SCFV**, pelo qual a unidade começou. O antigo Famílias (crianças) passa a ser o SCFV; Mulheres vira **Decolagem**; 50+ fica desativado (volta só em 2027); surgem **Famílias** (cadastro geral, para quem fica sem programa se outro encerrar) e **Programa do Leite**.
- **Decisão**:
  - O enum `Programa` vira a tabela `programa` (nome, ativo, ordem e um `codigo` interno, não editável), mantida pelo Administrador em Configurações > Programas (criar, renomear, ativar/desativar; nada é apagado). As listas de escolha mostram só os programas ativos; os filtros da lista de cadastros mostram todos, marcando os desativados, para consultar o histórico.
  - **Exceção do SCFV** (identificado por `codigo = 'SCFV'`), centralizada em `src/lib/programa-scfv.ts`: turno na aprovação e **aviso** (sem bloqueio) de faixa etária de 6 a 11 anos e 11 meses. A obrigatoriedade de ter criança na composição familiar entra no mesmo módulo na #44.
  - **Decolagem** recebe `codigo = 'DECOLAGEM'` só para manter o resumo e a marcação da Gerando Falcões onde a parceria existe (as mulheres desse programa). Não é regra de validação.
  - **Limites de vagas removidos** (desfaz a #33): tabela `limite_vagas`, tela de configuração, trava na aprovação e os textos "x / limite". A aprovação ativa a inscrição direto; o painel mostra quantos atendidos ativos há por programa e, no SCFV, por turno. A lista de espera continua como status, sem trava.
  - Migração em duas etapas (aditiva antes do deploy, destrutiva depois), com um gatilho provisório que sincroniza o enum antigo e a nova coluna enquanto os dois códigos podem estar no ar (ver [modelo-de-dados.md](modelo-de-dados.md#histórico-do-enum-programa-à-tabela-programa-45)).
- **Consequências**: a ONG cria programas sem depender de programador. Regras específicas por programa continuam exigindo código (hoje só o SCFV), o que é intencional: o sistema fica simples. A migração destrutiva apaga os limites de vagas cadastrados, sem volta; a produção não tinha cadastros reais e a demonstração tem só dados fictícios.

## 12. Ficha do responsável, com as crianças na composição familiar (#44)

- **Contexto**: na visita de 27/11/2026 e nas notas de WhatsApp da mesma data (issue #1), a ONG corrigiu a #37: o **cadastro principal é do responsável**, e as crianças ficam na composição familiar. Também pediu CPF obrigatório, NIS da família e da criança, CRAS e UBS obrigatórios (lista + texto livre), renda familiar única (sem renda por pessoa), nascimento obrigatório na composição, turno da escola e turno na ONG, motivo da procura (situações prioritárias do SCFV), "Participa de algum grupo" abaixo da rede de apoio e sem "Grupos de jovens", lazer na etapa de saúde e campos opcionais sempre visíveis. Em 03/12 o autor acrescentou: os dados da criança só são exigidos para inscrever no SCFV.
- **Decisão**:
  - A ficha completa (identificação, renda, moradia, documentos, saúde, termos) é sempre de um **adulto responsável**. O formulário avisa (sem bloquear) se a data de nascimento for de menor de 18 anos.
  - Cada pessoa da composição familiar tem nome, parentesco, nascimento (obrigatório) e "trabalha?". Quem é marcado como **"criança que vai participar das atividades da ONG"** precisa de escola, série/ano, turno/horário da escola (`PeriodoEscolar`), turno desejado na ONG, NIS (que na #48 deixou de bloquear: vira pendência) e motivo da procura, e vira uma **`pessoa` simples ligada ao responsável** (`responsavelId`); a linha da composição aponta para ela (`criancaId`). Foi preferido a uma tabela nova de crianças porque inscrição, turno, aviso de faixa etária, lista, busca, observações e exclusão já funcionam por `pessoa`. Uma família pode ter várias crianças. `escola`, `serie` e `periodoEscolar` continuam na `pessoa` e agora são da criança.
  - **O formulário não inscreve em programa** (nem pelo convite, que deixou de ter programa na #46): o colaborador inscreve na ficha. **Regra do SCFV** (em `src/lib/programa-scfv.ts`): inscrever no SCFV é inscrever uma criança participante com os dados completos; a ficha do responsável oferece "Inscrever no SCFV" para cada criança e bloqueia com mensagem quando falta criança ou dado. Turno (com o desejado já selecionado) e aviso de idade valem para a criança. Os demais programas inscrevem quem o colaborador escolher, sem regra.
  - **Motivo da procura**: múltipla escolha com as 11 situações prioritárias da Resolução CNAS nº 1/2013 (art. 3º) + "Outro motivo" (texto livre). É uma lista **PROVISÓRIA, a confirmar com a lista que a ONG vai enviar** (marcada no código). Por ser dado muito sensível de criança, aparece só na ficha da criança e na edição, com log `VER_MOTIVO_PROCURA`, e fica fora de qualquer CSV avulso; só o backup (ZIP) o leva, em arquivo próprio e com log, para o backup não perder dados.
  - **Termos**: condicionalidades iguais para todos os programas; autorização de uso de imagem **obrigatória** (Sim/Não), dada uma vez pelo responsável e válida para as crianças (o selo "sem autorização de imagem" das crianças segue a do responsável). Versão dos termos: `2026-12-v1`.
  - Etapas: "Família" vira **Composição familiar** (com rede de apoio e grupos); "Convivência e saúde" vira **Saúde e lazer** (problema de saúde, deficiência, UBS e lazer). O grupo recolhido "Mais informações" foi desfeito.
  - Exclusão (LGPD): anonimizar ou excluir o responsável leva junto as crianças participantes; excluir só a criança tira também a linha dela da composição. Na edição, desmarcar uma criança sem inscrição apaga o cadastro dela; com inscrição, a edição é recusada.
  - Migração em duas etapas (aditiva antes do deploy; destrutiva depois: apaga a renda por membro e o código `JOVENS`), ver [modelo-de-dados.md](modelo-de-dados.md#histórico-ficha-do-responsável-com-crianças-na-composição-familiar-44).
- **A confirmar com a ONG**: a lista oficial do motivo da procura; se a autorização de imagem é por família (como ficou) ou por criança; se a criança precisa de CPF.
- **Consequências**: fichas antigas no formato "ficha da criança" (só no ambiente de demonstração, que é repopulado) deixam de ser o padrão; a migração destrutiva apaga as rendas por membro já gravadas, sem volta (a produção não tinha cadastros reais).

## 13. Triagem a distância, sem programa e com localização (#46)

- **Contexto**: na visita de 27/11/2026 e nas notas de WhatsApp da mesma data (issue #1), revisadas pelo autor em 03/12, a ONG decidiu que a família faz a **triagem a distância** e conclui o cadastro presencialmente, mas que o colaborador também pode mandar o link da ficha completa; que a triagem **não define programa**; que **todo cadastro passa pela triagem** ("se não vira bagunça"); que a ONG atende **Taboão da Serra inteira**, com foco no Sítio das Madres (o mapeamento das ruas ainda não chegou); que a fila é **por ordem de chegada**; e que o CRAS não encaminha hoje. Substitui as issues #18, #39 e #41.
- **Decisão**:
  - **Formulário público de triagem** em `/triagem` (sem login, fora dos buscadores, com link para a política de privacidade): nome, telefone, CEP com busca no ViaCEP (cidade e bairro editáveis), como conheceu a ONG e, opcional, "o que você procura" (até 300 caracteres). Avisa que só esses dados são pedidos agora. Cria uma triagem **pendente** (`enviadaPeloSite`). O painel tem o botão **Copiar link da triagem**.
  - **Proteção contra abuso sem captcha externo** (que exigiria liberar outro domínio na CSP e mandar dados a terceiros): campo-isca escondido (preenchido, a resposta é de sucesso e nada é gravado), **5 envios por hora por IP** (tabela `envio_triagem_publica`, só com o hash do IP, limpa depois de 24 h, como o limite de login) e validação Zod no servidor.
  - **Sem programa** na triagem e no convite: `programaId` ficou opcional e deixou de ser usado (migração aditiva) e as colunas foram removidas numa migração destrutiva separada, depois do deploy.
  - **Origem do interesse** com as opções reais: Site, Rede social, Viu a placa / passou na frente, WhatsApp, Indicação, Presencial e Outro (valores novos acrescentados ao enum com `ALTER TYPE ... ADD VALUE`).
  - **Localização**: a triagem guarda cidade e bairro; a fila e a tela de cadastro mostram "Taboão da Serra · bairro" em Taboão (comparação sem acentos e sem maiúsculas) e só a cidade fora dela. O selo "Bairro na área atendida" e a lista `BAIRRO_ATENDIDO` saíram das telas (os dados ficam no banco). O mapeamento das ruas do Sítio das Madres chegou depois e virou um selo (#50): a regra única está em `ehSitioDasMadres` (`src/lib/localizacao.ts`), com as 20 ruas e os CEPs conferidos no ViaCEP. Vale o CEP de uma das ruas, o bairro "Sítio das Madres" (sem acentos nem maiúsculas) ou o logradouro (só em Taboão da Serra ou sem cidade, sem o prefixo "Rua"); a criança usa o endereço do responsável. Aparece na fila da triagem, na ficha e na lista de cadastros (que tem um filtro) e **não muda nenhuma regra**.
  - **Ações da fila** em botões evidentes (Corrigir dados, Aprovar, Lista de espera, Fora da área, Recusar) que abrem uma **janela modal** acessível (`<dialog>` nativo: foco preso, Esc fecha, título) para confirmar e escrever a observação.
  - **Dois caminhos** a partir da triagem aprovada: **Preencher cadastro agora** (modo entrevista com nome, telefone, CEP, cidade e bairro da triagem) ou **Enviar link da ficha** (o convite). **Cada triagem gera no máximo um cadastro** (`triagem.pessoaId` único), garantido no banco e nas duas gravações (a mesma trava por triagem do convite e a condição `pessoaId IS NULL` no próprio `UPDATE`); preencher agora invalida o link pendente, e um link usado depois disso é recusado. A fila mostra **Cadastro concluído** com o link da ficha. O **Novo cadastro avulso** saiu de `/painel/cadastros` (o endereço antigo explica o caminho novo).
- **Consequências**: a família pode demonstrar interesse sozinha, sem esperar a equipe, e o painel deixa de ter cadastros sem triagem. Triagens antigas sem cidade mostram só o bairro. A migração destrutiva apaga o programa de interesse das triagens antigas, sem volta (informação que a ONG decidiu não usar).

## 14. Papéis Administrador e Colaborador e login por nome de usuário (#40)

- **Contexto**: na visita de 27/11/2026 a ONG explicou que não há distinção entre técnico e equipe: todos são colaboradores e todos registram observações sobre as famílias. E o login por e-mail obrigaria a equipe a usar o e-mail pessoal.
- **Decisão**:
  - Dois papéis: **Administrador** (`ADMIN`: usuários, programas, listas, exportação, exclusão e anonimização) e **Colaborador** (`COLABORADOR`: todo o resto, inclusive ver e registrar observações técnicas e consentimentos). `TECNICO` e `EQUIPE` viraram `COLABORADOR`.
  - Login por **nome de usuário** (`usuario`: único, minúsculo, 3 a 40 caracteres, letras sem acento, números, ponto, hífen e sublinhado, como `elisangela.silva`). O e-mail ficou **opcional**. Durante a transição o campo "Usuário" também aceita o e-mail de quem tem um (texto com "@"); a tela e o guia dizem que o certo é o usuário. O hash falso e o limite de tentativas continuam; a chave do limite é o nome de usuário da conta.
  - Migração em duas etapas para o site não quebrar no deploy: (a) **aditiva** antes do deploy (valor `COLABORADOR` no enum, em migração separada porque um valor novo só pode ser usado depois do commit; coluna `usuario` preenchida a partir da parte do e-mail antes do @, sem acento e com sufixo numérico em conflito, NOT NULL e única; e-mail opcional; um **gatilho provisório** gera o `usuario` quando o código antigo cria um usuário só com e-mail); depois o deploy do código, que trata `TECNICO` e `EQUIPE` como colaborador e só grava `ADMIN` ou `COLABORADOR`; (c) **destrutiva**: `UPDATE` dos papéis antigos, recriação do enum só com `ADMIN` e `COLABORADOR` e remoção do gatilho. A (c) roda **antes** do deploy da limpeza do código (ao contrário da #46): o cliente Prisma do código intermediário conhece os quatro valores e funciona com o enum já reduzido, enquanto o código final, que só conhece dois, não poderia ler um `TECNICO` que ainda estivesse no banco.
- **Consequências**: menos papéis para explicar e nenhum e-mail pessoal obrigatório. As observações técnicas passam a ser vistas por toda a equipe logada (risco aceito pela ONG; a leitura continua registrada no log e a exportação continua só do administrador). A política de privacidade foi atualizada (versão `2026-12-v3`). Quem já tinha conta recebeu um nome de usuário gerado do e-mail, que aparece em "Minha conta".

## 15. Impressão da ficha e ficha em branco (#21)

- **Contexto**: na visita de 27/11/2026 a ONG disse que "é uma necessidade imprimir para papel". Há dois usos: arquivar ou assinar a ficha já preenchida e preencher à mão quando faltar internet.
- **Decisão**:
  - **Ficha preenchida**: botão **Imprimir ficha** na ficha do responsável, que abre `/painel/cadastros/[id]/imprimir` (qualquer usuário logado; a ficha da criança leva à do responsável). Folha A4 com CSS de impressão (`@page`, `print:hidden` no menu e nos botões), cabeçalho com a logo, o nome da ONG, a data e quem imprimiu; identificação, composição familiar com as crianças participantes e os dados delas, inscrições, situação socioeconômica, documentos, saúde e lazer, os textos dos termos com a resposta, a versão, a data e quem aceitou, e as linhas de assinatura do responsável e do colaborador. O botão **Imprimir** chama `window.print()` num componente cliente (a CSP não permite script inline). Sem gerador de PDF no servidor: o "Salvar como PDF" do navegador já resolve.
  - **Sigilosos fora por padrão**: observações técnicas e motivo da procura só entram com a opção explícita "Incluir informações sigilosas", com aviso sobre o papel; o log registra `IMPRIMIR_FICHA` ou `IMPRIMIR_FICHA_SIGILOSOS`.
  - **Ficha em branco** em `/painel/ficha-em-branco` (link na página inicial do painel): a mesma estrutura, com linhas, caixinhas para as opções, duas crianças e os termos completos.
  - **Uma lista de campos só**: os rótulos e as seções ficam em `src/lib/campos-ficha.ts`, usados pelo formulário, pela ficha impressa e pela ficha em branco; as opções vêm de `rotulos.ts` e `programa-scfv.ts` e os termos de `termos.ts`. Mudar um campo em um lugar muda os três.
- **Consequências**: a ficha impressa sai do controle do sistema; o risco fica reduzido pelos sigilosos fora por padrão e pelo registro no log. A ficha em branco precisa ser digitada depois pela equipe (pela triagem, "Preencher cadastro agora").

## 16. Prazo de guarda e contato oficial na política (#42)

- **Contexto**: a política de privacidade tinha dois TODOs que dependiam da ONG: o prazo de guarda e o contato para pedidos dos titulares. A ONG respondeu na visita de 27/11/2026 e enviou o contato da instituição em 03/12.
- **Decisão**:
  - **Prazo de guarda**: 10 anos depois do desligamento, conforme informado pela ONG, valendo também para as fichas em papel. Durante o prazo, quando a guarda é obrigatória, o pedido de exclusão é atendido pela **anonimização** já existente, e a política diz isso em linguagem simples.
  - **Contato**: e-mail janelaparaofuturo@janelaparaofuturo.org.br e telefone/WhatsApp (11) 96760-0745, com links `mailto:` e `tel:`, além do atendimento presencial.
  - Política na versão `2026-12-v4` (03/12/2026). Os termos do cadastro não mudaram (`VERSAO_TERMOS` continua `2026-12-v1`).
- **Consequências**: os titulares sabem a quem pedir e por quanto tempo os dados ficam. Ainda não há limpeza automática depois dos 10 anos nem prazo para as triagens que não viraram cadastro (pendências em [seguranca-e-lgpd.md](seguranca-e-lgpd.md)). A revisão jurídica continua pendente.

## 17. Inscrição em um passo (#53)

- **Contexto**: na reunião de 08/12/2026 a ONG pediu para tirar o passo de aprovar a inscrição, em todos os programas.
- **Decisão**: **Inscrever** cria a inscrição ativa (no SCFV, com o turno no mesmo passo) ou, marcando a opção, direto na lista de espera. O status **Pré-inscrita** deixou de existir, inclusive no enum do banco. O alerta de duplicidade passou para a hora de inscrever. Substitui o que as decisões anteriores dizem sobre turno e aviso "na aprovação".
- **Consequências**: menos cliques; as pré-inscrições antigas viraram ativas, e as do SCFV ficaram sem turno até a equipe escolher (o painel avisa).

## 18. Decolagem aberto a homens (#54)

- **Contexto**: na reunião de 08/12/2026 a ONG explicou que na Gerando Falcões o Decolagem é só para mulheres, mas na Janela para o Futuro homens também podem participar.
- **Decisão**: a inscrição não olha gênero (como já era). O resumo e a marcação da Gerando Falcões aparecem para identidade de gênero **mulher cis** ou **mulher trans**. Sem identidade registrada, aparecem com o aviso "lance na Gerando Falcões só se a participante for mulher"; com outra identidade, só o aviso de que não é lançado (ajuste de 10/12/2026). A política de privacidade ganhou nova versão (2026-12-v5). Substitui o "Decolagem (mulheres)" da decisão sobre os programas.
- **Consequências**: como a identidade de gênero é dado sensível, uma mulher que não consentiu em guardá-lo continua tendo o resumo; quem confere se é mulher, nesse caso, é a equipe.

## 19. Alergia da criança gravada sem consentimento (#49)

- **Contexto**: a condição de saúde ou alergia dependia do consentimento de dados sensíveis. Se a família recusasse, a equipe ficava sem saber de uma alergia grave durante as atividades.
- **Decisão** (dono do projeto, 10/12/2026): é gravada, mostrada e impressa mesmo sem o consentimento, e a revogação não a apaga (LGPD, art. 11, II, "e", e art. 14). Termo na versão `2026-12-v2` e política na `2026-12-v6`.
- **Consequências**: continua fora do CSV geral, dentro do backup e apagada na anonimização. Fichas em que o campo já tinha sido descartado precisam ser preenchidas de novo em **Editar ficha**. A base legal ainda passa pela revisão jurídica.
