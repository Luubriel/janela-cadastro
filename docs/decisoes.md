# Registro de decisões

Formato simples: **contexto**, **decisão**, **consequências**.

## 1. PostgreSQL em vez de MySQL

- **Contexto**: MySQL era a alternativa mais conhecida, mas a hospedagem gratuita planejada (Neon) é PostgreSQL, e o modelo usa listas e busca sem acento.
- **Decisão**: usar **PostgreSQL** com Prisma.
- **Consequências**: arrays nativos (rede de apoio, benefícios, instalações), extensão `unaccent` na busca por nome, restrições únicas e travas de transação (`pg_advisory_xact_lock`) para as vagas. Hospedagem gratuita viável. Quem só conhece MySQL precisa de um pequeno aprendizado.

## 2. Login próprio, sem biblioteca de autenticação

- **Contexto**: o sistema tem poucos usuários internos (a equipe), sem login social e sem cadastro público de contas. Bibliotecas de autenticação trazem muito mais do que o necessário.
- **Decisão**: implementar login próprio: senha com **scrypt**, sessão no banco com **hash do token**, duração de 8 h, papéis `ADMIN`, `TECNICO` e `EQUIPE`, e uma camada única de verificação (`dal.ts`).
- **Consequências**: poucas dependências e comportamento fácil de explicar e auditar. Em troca, a manutenção da segurança é nossa: não há recuperação de senha por e-mail nem autenticação em dois fatores (a troca de senha é feita pelo administrador, que define uma senha temporária, ou na própria conta). O limite de tentativas de login existe e é guardado no banco (veja [seguranca-e-lgpd.md](seguranca-e-lgpd.md)).

## 3. Cache Components desligado

- **Contexto**: o Next.js 16 oferece Cache Components, que guarda partes das páginas. O sistema é um painel com dados pessoais e deve sempre mostrar o estado atual do banco.
- **Decisão**: manter desligado (`next.config.ts`); as páginas são geradas a cada acesso.
- **Consequências**: nenhum dado de atendido fica em cache do servidor ou do navegador, e as vagas mostradas são sempre atuais. Perde-se um pouco de desempenho, irrelevante para o volume da ONG.

## 4. Convite em vez de formulário público

- **Contexto**: um formulário aberto na internet receberia cadastros de pessoas fora da área, duplicados e spam, e exporia dados sensíveis a abuso. A ONG precisa antes do **estudo de território**.
- **Decisão**: o formulário só abre por **link único**, gerado após a triagem aprovada, enviado pelo WhatsApp, válido por 7 dias e de uso único.
- **Consequências**: a ONG controla quem se cadastra e as vagas. A pessoa não precisa de conta. Há uma etapa a mais para a equipe (triagem), e o formulário curto de interesse no site fica como trabalho futuro (issue #18).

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
- **Consequências**: a migração apaga os valores já gravados, sem volta; quando foi aplicada, a produção não tinha cadastros reais, e o ambiente de demonstração tinha só dados fictícios. A avaliação de fragilidade de vínculos, se for necessária, fica nas observações técnicas (texto livre, só para técnico e administrador).

## 10. Ajustes da ficha confirmados pela ONG (CEP, renda e despesas, período escolar)

- **Contexto**: em 26/11/2026 a coordenação da ONG respondeu por áudio às dúvidas da ficha (issue #1): o CEP é prioridade "para saber de onde a pessoa vem"; o "incluir renda" do transporte era o **gasto mensal**, e as despesas mensais já englobam o transporte, então ela sugeriu mostrar **renda mensal e despesas lado a lado**; em Famílias a ficha é da criança e pode ter escola, série e turno.
- **Decisão**:
  - **CEP obrigatório** no convite, no modo entrevista e na edição (e-mail continua opcional). A busca no ViaCEP continua; se o serviço falhar ou o CEP não existir, a pessoa digita o endereço à mão. Numa ficha antiga sem CEP, a edição pede o CEP e leva direto ao campo (não bloqueia a correção de outro campo antes disso, mas o CEP precisa ser preenchido para salvar).
  - **Renda e despesas lado a lado** na etapa 3 (um embaixo do outro no celular), com a ajuda "inclua aluguel, contas, alimentação e transporte". O campo **gasto com transporte** foi removido (formulário, ficha, revisão, exportação e banco). "Meio de transporte" (a lista) continua. A migração é feita em duas partes: \`periodo_escolar\` (aditiva) e \`remove_gasto_transporte\` (destrutiva), para poder publicar sem janela de erro (primeiro a coluna nova, depois o código, por fim a remoção).
  - **Famílias**: rótulos "Escola onde a criança estuda" e "Série/ano" (opcionais) e novo campo **"Período em que a criança estuda"** (Manhã, Tarde, Integral, Não estuda), guardado como enum \`PeriodoEscolar\` em \`pessoa.periodoEscolar\` (e não texto livre) para permitir filtros e a dica sem ambiguidade. Aparece na ficha e no CSV e, ao aprovar a inscrição, vira uma **dica** ("estuda de manhã: sugerir o turno da tarde"). O turno nunca é escolhido automaticamente.
- **Ainda a confirmar com a ONG**: se "renda mensal" é a da própria pessoa ou a renda familiar total (por ora, continua a renda familiar total, com a soma sugerida das rendas da família) e se escola e série serão obrigatórias em Famílias (por ora, opcionais).
- **Consequências**: a migração de remoção apaga os valores já gravados de gasto com transporte, sem volta; a produção ainda não tinha cadastros reais e a demonstração tem só dados fictícios.
