# Modelo de dados

Fonte: [`prisma/schema.prisma`](../prisma/schema.prisma). No banco, as tabelas têm nomes em `snake_case` (por exemplo `membro_familiar`).

## Diagrama

Por legibilidade, o diagrama mostra os campos principais; a lista completa de campos de `pessoa` está no schema.

```mermaid
erDiagram
    USUARIO ||--o{ SESSAO : "tem"
    USUARIO ||--o{ TRIAGEM : "avalia"
    USUARIO ||--o{ CONVITE : "cria"
    USUARIO ||--o{ INSCRICAO : "ativa"
    USUARIO ||--o{ OBSERVACAO_TECNICA : "escreve"
    USUARIO ||--o{ LOG_AUDITORIA : "gera"
    PROGRAMA ||--o{ INSCRICAO : "tem"
    TRIAGEM ||--o{ CONVITE : "origina"
    TRIAGEM |o--o| PESSOA : "gera no máximo um cadastro"
    PESSOA ||--o| CONVITE : "preenche"
    PESSOA ||--o{ MEMBRO_FAMILIAR : "tem"
    PESSOA ||--o{ INSCRICAO : "tem"
    PESSOA ||--o{ CONSENTIMENTO : "assina"
    PESSOA ||--o{ OBSERVACAO_TECNICA : "recebe"

    USUARIO {
        string id PK
        string nome
        string email UK
        string senhaHash
        boolean trocarSenha
        enum papel "ADMIN, COLABORADOR"
        boolean ativo
    }
    SESSAO {
        string id PK
        string tokenHash UK
        string usuarioId FK
        datetime expiraEm
    }
    PROGRAMA {
        string id PK
        string nome "único sem diferenciar maiúsculas"
        boolean ativo
        int ordem
        string codigo UK "interno: SCFV, DECOLAGEM"
    }
    TRIAGEM {
        string id PK
        string nome
        string telefone
        string cep
        string cidade
        string bairro
        string motivo
        enum origem "SITE, REDE_SOCIAL, PLACA, WHATSAPP, INDICACAO, PRESENCIAL, OUTRO"
        boolean enviadaPeloSite
        enum status "PENDENTE, APROVADA, FORA_DA_AREA, LISTA_ESPERA, RECUSADA"
        string avaliadoPorId FK
        string pessoaId FK "único"
    }
    CONVITE {
        string id PK
        string tokenHash UK
        string triagemId FK
        string criadoPorId FK
        datetime expiraEm
        datetime usadoEm
        string pessoaId FK
    }
    PESSOA {
        string id PK
        string nomeCompleto
        string cpf UK "obrigatório para o responsável"
        string nis "NIS da família ou da criança"
        string responsavelId FK "só na criança participante"
        date dataNascimento
        datetime anonimizadaEm
        string telefonePrincipal
        string cep "obrigatório no cadastro"
        enum periodoEscolar "criança: MANHA, TARDE, INTEGRAL, NAO_ESTUDA"
        enum turnoDesejado "criança: MANHA, TARDE"
        boolean condicaoSaude "criança: sensivel"
        string condicaoSaudeQual "criança: sensivel"
        string_array motivoProcura "criança: muito sensível"
        enum etnia "sensivel"
        enum identidadeGenero "sensivel"
        boolean problemaSaude "sensivel"
        boolean deficiencia "sensivel"
        enum origemCadastro "CONVITE, PAINEL"
    }
    MEMBRO_FAMILIAR {
        string id PK
        string pessoaId FK
        string nome
        string parentesco
        date dataNascimento "obrigatória no formulário"
        string criancaId FK "criança participante"
    }
    INSCRICAO {
        string id PK
        string pessoaId FK
        string programaId FK
        int ano
        enum turno "só SCFV: MANHA, TARDE"
        enum status "ATIVA, LISTA_ESPERA, DESLIGADA"
        datetime cadastradaGerandoFalcoesEm
        string aprovadoPorId FK
    }
    CONSENTIMENTO {
        string id PK
        string pessoaId FK
        enum tipo "CONDICIONALIDADES, DADOS_SENSIVEIS, USO_IMAGEM"
        string versaoTermo
        boolean aceito
        string nomeResponsavel
        datetime revogadoEm
    }
    OBSERVACAO_TECNICA {
        string id PK
        string pessoaId FK
        string texto
        string autorId FK
    }
    OPCAO_LISTA {
        string id PK
        enum tipo "CRAS, UBS, BAIRRO_ATENDIDO"
        string nome
        boolean ativo
    }
    LOG_AUDITORIA {
        string id PK
        string usuarioId FK
        string acao
        string entidade
        string entidadeId
        datetime criadoEm
    }
```

`opcao_lista` não tem relação por chave estrangeira: a ficha guarda o **texto** do CRAS, da UBS e do bairro, para que mudar a lista não altere cadastros antigos.

## Entidades

| Tabela | Para que serve |
|---|---|
| `usuario` | Pessoa da equipe com acesso ao painel. Guarda o **nome de usuário** do login (único, minúsculo, 3 a 40 caracteres), o e-mail (opcional), o hash da senha (nunca a senha), o papel (`ADMIN` ou `COLABORADOR`) e se está ativa. Usuários são desativados, não apagados. |
| `tentativa_login` | Falhas de login (hash SHA-256 do nome de usuário, na coluna `emailHash`, IP e data) para o limite de tentativas; registros com mais de 24 h são apagados. |
| `sessao` | Sessão de login. Guarda só o hash (SHA-256) do token do cookie e a data de expiração (8 h). |
| `triagem` | Interessado que ainda não é atendido (#46): nome, telefone, CEP, cidade e bairro (do ViaCEP, editáveis), como conheceu a ONG (`origem`), o que procura (`motivo`, texto curto opcional), se veio pelo formulário público (`enviadaPeloSite`) e o resultado da triagem (status, observação, quem avaliou e quando). **Sem programa**: a inscrição é feita depois, na ficha. `pessoaId` (único) é o cadastro gerado a partir dela, pelo modo entrevista ou pelo convite: no máximo um por triagem. |
| `convite` | "Link da ficha" gerado para uma triagem aprovada e sem cadastro. O formulário abre preenchido com nome, telefone, CEP, cidade e bairro da triagem (#51), sem dados na URL. Guarda o hash do token, a validade (7 dias), quando foi usado e a pessoa cadastrada por ele. Sem programa (#46). |
| `envio_triagem_publica` | Envios do formulário público de triagem (hash do IP e data), para o limite de 5 por hora; registros com mais de 24 h são apagados. |
| `pessoa` | Duas formas (#44). **Responsável** (`responsavelId` vazio): a **ficha de cadastro** completa de um adulto, com identificação (CPF obrigatório, NIS da família), endereço, escolaridade, renda familiar, moradia, benefícios, documentos, saúde, CRAS e UBS (obrigatórios), termos e origem do cadastro (convite ou painel). **Criança participante** (`responsavelId` = o responsável): cadastro simples com nome, nascimento, escola, série, turno/horário da escola (`periodoEscolar`), turno desejado na ONG, NIS da criança, condição de saúde ou alergia (`condicaoSaude`, `condicaoSaudeQual`) e motivo da procura; endereço, contato, renda e termos são os do responsável. Assim inscrição, turno e aviso de faixa etária continuam por pessoa. |
| `membro_familiar` | Composição familiar do responsável: nome, parentesco, nascimento e se trabalha (até 15 por ficha). Sem renda por membro: vale só a renda familiar total. Quando é uma criança que vai participar das atividades, `criancaId` aponta para a `pessoa` dela. |
| `programa` | Programas da ONG, mantidos pelo Administrador: nome, ativo e ordem de exibição. Desativados, não apagados. O `codigo` (não editável) marca os comportamentos internos: `SCFV` (turno e aviso de faixa etária) e `DECOLAGEM` (Gerando Falcões). |
| `inscricao` | Participação da pessoa em um programa em um ano: status (ativa, lista de espera ou desligada; nasce ativa), turno (só SCFV), quem ativou e quando (`aprovadoPorId` e `aprovadoEm`), e a data do lançamento na Gerando Falcões (Decolagem). Há uma só por pessoa, programa e ano. |
| `consentimento` | Registro de cada aceite dos termos: tipo, **versão do termo**, aceite ou recusa, nome de quem aceitou e data. Revogar grava `revogadoEm` e mantém o histórico. |
| `observacao_tecnica` | Texto livre da equipe técnica sobre vulnerabilidades sociofamiliares, com autor e data. Visível para todos os usuários logados (#40). |
| `opcao_lista` | Listas mantidas pela ONG: CRAS e UBS. Opções são desativadas, não apagadas. A lista de bairros atendidos (`BAIRRO_ATENDIDO`) saiu das telas na #46, mas os dados continuam no banco. |
| `log_auditoria` | Registro de quem fez o quê (ação, entidade, id e data). Ver [seguranca-e-lgpd.md](seguranca-e-lgpd.md). |

### Regras garantidas pelo banco

- `usuario.email`, `sessao.tokenHash`, `convite.tokenHash`, `pessoa.cpf` e `triagem.pessoaId` são **únicos** (cada triagem gera no máximo um cadastro e cada cadastro vem de no máximo uma triagem).
- `inscricao`: única por `(pessoaId, programaId, ano)`.
- `programa`: `codigo` único; nome único sem diferenciar maiúsculas (índice `programa_nome_minusculo_key` em `lower(nome)`, criado na migração SQL porque o Prisma não representa índice por expressão); o nome não pode ser vazio (`CHECK`). A inscrição aponta para o programa com `ON DELETE RESTRICT`: um programa em uso não pode ser apagado. Triagem e convite não têm mais programa (colunas removidas na #46).
- `opcao_lista`: única por `(tipo, nome)`.
- Apagar uma `pessoa` apaga em cascata seus membros familiares, inscrições, consentimentos, observações e as crianças ligadas a ela (`responsavelId`, `ON DELETE CASCADE`); apagar uma criança deixa `membro_familiar.criancaId` vazio (`SET NULL`), mas a exclusão pelo painel também tira a linha da composição. Apagar um `usuario` apaga suas sessões. Apagar uma `pessoa` deixa `triagem.pessoaId` vazio (`SET NULL`).
- `membro_familiar.criancaId` é único: cada criança participante está em uma só linha da composição.
- A extensão `unaccent` (migração `extensao_unaccent`) permite buscar nomes sem diferenciar acentos.

## Campos sensíveis

| Campo | Por quê | Proteção no sistema |
|---|---|---|
| `etnia`, `identidadeGenero`, `problemaSaude`, `problemaSaudeQual`, `deficiencia`, `deficienciaQual` | Dados pessoais **sensíveis** (LGPD, art. 5º, II e art. 11) | Só são gravados se o consentimento `DADOS_SENSIVEIS` **mais recente** estiver aceito e não revogado. Sem ele, os campos ficam vazios (`null`) no banco; ao revogar na ficha, são apagados. |
| `condicaoSaude`, `condicaoSaudeQual` (criança) | Dado de saúde (**sensível**, LGPD art. 11) de criança (#49) | É gravado **mesmo sem** o consentimento `DADOS_SENSIVEIS` do responsável, e revogar não apaga (proteção da vida e segurança da criança, LGPD art. 11, II, "e", e art. 14). Aparece na ficha da criança e **sempre** na impressão (segurança nas atividades). Fora do `cadastros.csv` e de qualquer CSV avulso: só no backup (ZIP), em `saude-criancas.csv` |
| `cpf`, `rg`, `nis` | Identificadores | CPF único; CPF repetido é recusado. NIS com dígito verificador conferido quando informado. O NIS é semi-obrigatório (#48): vazio não bloqueia, e a pendência é calculada na hora (não há coluna) |
| `motivoProcura`, `motivoProcuraOutro` (criança) | Situações prioritárias do SCFV (violência, exploração sexual, trabalho infantil...): dado **muito sensível** de criança | Aparece só na ficha da criança (e na edição da ficha do responsável), para a equipe logada; cada acesso grava `VER_MOTIVO_PROCURA` no log. Fora do `cadastros.csv` e de qualquer CSV avulso: só no backup (ZIP), em `motivos-procura.csv`, com log próprio |
| `rendaFamiliarTotal`, `beneficios`, `membrosFamilia` | Situação socioeconômica | Acesso só pelo painel autenticado |
| `observacao_tecnica.texto` | Avaliação técnica de vulnerabilidade | Só a equipe logada; leitura é registrada no log; fora do `cadastros.csv` (só no `observacoes.csv`, exportação do ADMIN) |
| Dados de crianças (`escola`, `serie`, `periodoEscolar`, `turnoDesejado`, `nis`, nascimento) | Dados de criança (LGPD, art. 14) | Informados e consentidos pelo responsável legal na ficha dele; a autorização de imagem do responsável vale para as crianças |

### Remoção da religião

A ficha em papel tinha o campo **religião**. Ele **foi removido**: é dado sensível (LGPD, art. 5º, II) e não é necessário para o atendimento, o que contraria o princípio da **necessidade** (art. 6º, III). Por isso não existe coluna de religião no schema, nem campo no formulário ou no CSV.

## Histórico: ficha do responsável com crianças na composição familiar (#44)

Até dezembro de 2026, no SCFV a ficha era da própria criança (escola, série e período na `pessoa` principal) e cada membro da família tinha renda. A troca foi feita em duas migrações:

1. `20261203120000_responsavel_criancas` (aditiva, antes do deploy): cria em `pessoa` as colunas `nis`, `responsavelId` (com chave e índice), `turnoDesejado`, `motivoProcura` e `motivoProcuraOutro`, e em `membro_familiar` a coluna `criancaId` (única, com chave). O código antigo ignora tudo isso.
2. `20261203130000_remove_renda_membro` (destrutiva, depois do deploy): apaga `membro_familiar.renda` e retira o código `JOVENS` ("Grupos de jovens", que saiu das opções) de `pessoa.gruposParticipa`.

`escola`, `serie` e `periodoEscolar` continuam em `pessoa`, agora usados pela criança participante.

## Histórico: do enum `Programa` à tabela `programa` (#45)

Até dezembro de 2026, o programa era um enum (`MULHERES`, `FAMILIAS`, `MAIS_50`) e havia a tabela `limite_vagas`. A troca foi feita em duas migrações, para publicar sem quebrar o site:

1. `20261203100000_programas_tabela` (aditiva, antes do deploy): cria `programa` com os 5 programas iniciais (SCFV ← `FAMILIAS`, Decolagem ← `MULHERES`, 50+ desativado ← `MAIS_50`, Famílias e Programa do Leite), cria as colunas `programaId` (nulas), preenche-as a partir do enum, cria índices e chaves estrangeiras e torna o enum opcional. Um gatilho provisório mantém enum e `programaId` em sincronia enquanto o código antigo e o novo podem estar no ar ao mesmo tempo.
2. `20261203110000_remove_enum_programa` (destrutiva, depois do deploy): remove o gatilho, torna `programaId` obrigatório e apaga as colunas do enum, o tipo `Programa` e a tabela `limite_vagas`.

## Histórico: triagem a distância, sem programa (#46)

1. `20261203140000_triagem_a_distancia` (aditiva, antes do deploy): acrescenta `REDE_SOCIAL` e `PLACA` ao enum `OrigemInteresse` (`ALTER TYPE ... ADD VALUE`, que roda em transação no PostgreSQL 12+ desde que o valor novo não seja usado na mesma transação); cria em `triagem` as colunas `cidade`, `motivo`, `enviadaPeloSite` e `pessoaId` (única, com chave `ON DELETE SET NULL`), preenchendo `pessoaId` a partir dos convites já usados; torna `programaId` opcional em `triagem` e `convite`; cria a tabela `envio_triagem_publica`. O código antigo continua funcionando sobre esse banco.
2. `20261203150000_remove_programa_triagem_convite` (destrutiva, depois do deploy do código novo, que não lê essas colunas): apaga `programaId` de `triagem` e `convite`.

## Inscrição em um passo (#53)

A migração `20261210130000_inscricao_sem_pre_inscrita` tira o status `PRE_INSCRITA`. Numa transação só, ela passa as pré-inscrições existentes para `ATIVA` e recria o enum `StatusInscricao` sem o valor (o Postgres não remove um valor de enum), com `ATIVA` como padrão. Nenhuma inscrição é apagada. As convertidas ficam sem `aprovadoPorId`/`aprovadoEm`, porque ninguém as aprovou, e, no SCFV, sem turno: o sistema nunca escolhe o turno sozinho, então a ficha e o início do painel avisam para a equipe definir.

Na publicação, aplique a migração e publique o código em seguida: entre uma coisa e outra, a versão antiga não consegue criar inscrições (mostra o erro genérico), e voltar para ela depois exigiria devolver o valor ao enum.
