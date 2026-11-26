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
