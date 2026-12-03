# Modelo de dados

Fonte: [`prisma/schema.prisma`](../prisma/schema.prisma). No banco, as tabelas têm nomes em `snake_case` (por exemplo `membro_familiar`).

## Diagrama

Por legibilidade, o diagrama mostra os campos principais; a lista completa de campos de `pessoa` está no schema.

```mermaid
erDiagram
    USUARIO ||--o{ SESSAO : "tem"
    USUARIO ||--o{ TRIAGEM : "avalia"
    USUARIO ||--o{ CONVITE : "cria"
    USUARIO ||--o{ INSCRICAO : "aprova"
    USUARIO ||--o{ OBSERVACAO_TECNICA : "escreve"
    USUARIO ||--o{ LOG_AUDITORIA : "gera"
    PROGRAMA ||--o{ TRIAGEM : "recebe interessado"
    PROGRAMA ||--o{ CONVITE : "é do"
    PROGRAMA ||--o{ INSCRICAO : "tem"
    TRIAGEM ||--o{ CONVITE : "origina"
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
        enum papel "ADMIN, TECNICO, EQUIPE"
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
        string bairro
        string programaId FK
        enum origem
        enum status "PENDENTE, APROVADA, FORA_DA_AREA, LISTA_ESPERA, RECUSADA"
        string avaliadoPorId FK
    }
    CONVITE {
        string id PK
        string tokenHash UK
        string programaId FK
        string triagemId FK
        string criadoPorId FK
        datetime expiraEm
        datetime usadoEm
        string pessoaId FK
    }
    PESSOA {
        string id PK
        string nomeCompleto
        string cpf UK
        date dataNascimento
        datetime anonimizadaEm
        string telefonePrincipal
        string cep "obrigatório no cadastro"
        enum periodoEscolar "só SCFV: MANHA, TARDE, INTEGRAL, NAO_ESTUDA"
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
        decimal renda
    }
    INSCRICAO {
        string id PK
        string pessoaId FK
        string programaId FK
        int ano
        enum turno "só SCFV: MANHA, TARDE"
        enum status "PRE_INSCRITA, ATIVA, LISTA_ESPERA, DESLIGADA"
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
| `usuario` | Pessoa da equipe com acesso ao painel. Guarda o hash da senha (nunca a senha), o papel (`ADMIN`, `TECNICO`, `EQUIPE`) e se está ativa. Usuários são desativados, não apagados. |
| `tentativa_login` | Falhas de login (hash SHA-256 do e-mail, IP e data) para o limite de tentativas; registros com mais de 24 h são apagados. |
| `sessao` | Sessão de login. Guarda só o hash (SHA-256) do token do cookie e a data de expiração (8 h). |
| `triagem` | Interessado que ainda não é atendido: nome, telefone, CEP/bairro, programa, origem do contato e o resultado do estudo de território (status, observação, quem avaliou e quando). |
| `convite` | Link único gerado para uma triagem aprovada. Guarda o hash do token, a validade (7 dias), quando foi usado e a pessoa cadastrada por ele. |
| `pessoa` | A **ficha de cadastro** do atendido: identificação, endereço, escolaridade, renda, moradia, benefícios, documentos, convivência, saúde, escola, série e período escolar (crianças) e origem do cadastro (convite ou painel). |
| `membro_familiar` | Composição familiar: nome, parentesco, nascimento, se trabalha e renda de cada familiar (até 15 por ficha). |
| `programa` | Programas da ONG, mantidos pelo Administrador: nome, ativo e ordem de exibição. Desativados, não apagados. O `codigo` (não editável) marca os comportamentos internos: `SCFV` (turno e aviso de faixa etária) e `DECOLAGEM` (Gerando Falcões). |
| `inscricao` | Participação da pessoa em um programa em um ano: status, turno (só SCFV), quem aprovou e quando, e a data do lançamento na Gerando Falcões (Decolagem). Há uma só por pessoa, programa e ano. |
| `consentimento` | Registro de cada aceite dos termos: tipo, **versão do termo**, aceite ou recusa, nome de quem aceitou e data. Revogar grava `revogadoEm` e mantém o histórico. |
| `observacao_tecnica` | Texto livre da equipe técnica sobre vulnerabilidades sociofamiliares, com autor e data. Visível só para `TECNICO` e `ADMIN`. |
| `opcao_lista` | Listas mantidas pela ONG: CRAS, UBS e bairros da área de atendimento. Opções são desativadas, não apagadas. |
| `log_auditoria` | Registro de quem fez o quê (ação, entidade, id e data). Ver [seguranca-e-lgpd.md](seguranca-e-lgpd.md). |

### Regras garantidas pelo banco

- `usuario.email`, `sessao.tokenHash`, `convite.tokenHash` e `pessoa.cpf` são **únicos**.
- `inscricao`: única por `(pessoaId, programaId, ano)`.
- `programa`: `codigo` único; nome único sem diferenciar maiúsculas (índice `programa_nome_minusculo_key` em `lower(nome)`, criado na migração SQL porque o Prisma não representa índice por expressão); o nome não pode ser vazio (`CHECK`). Triagem, convite e inscrição apontam para o programa com `ON DELETE RESTRICT`: um programa em uso não pode ser apagado.
- `opcao_lista`: única por `(tipo, nome)`.
- Apagar uma `pessoa` apaga em cascata seus membros familiares, inscrições, consentimentos e observações; apagar um `usuario` apaga suas sessões.
- A extensão `unaccent` (migração `extensao_unaccent`) permite buscar nomes sem diferenciar acentos.

## Campos sensíveis

| Campo | Por quê | Proteção no sistema |
|---|---|---|
| `etnia`, `identidadeGenero`, `problemaSaude`, `problemaSaudeQual`, `deficiencia`, `deficienciaQual` | Dados pessoais **sensíveis** (LGPD, art. 5º, II e art. 11) | Só são gravados se o consentimento `DADOS_SENSIVEIS` **mais recente** estiver aceito e não revogado. Sem ele, os campos ficam vazios (`null`) no banco; ao revogar na ficha, são apagados. |
| `cpf`, `rg` | Identificadores | CPF único; CPF repetido é recusado |
| `rendaFamiliarTotal`, `beneficios`, `membrosFamilia` | Situação socioeconômica | Acesso só pelo painel autenticado |
| `observacao_tecnica.texto` | Avaliação técnica de vulnerabilidade | Só `TECNICO` e `ADMIN`; leitura é registrada no log; fora do `cadastros.csv` (só no `observacoes.csv`, exportação do ADMIN) |
| Dados de crianças (`escola`, `serie`, `periodoEscolar`, nascimento) | Dados de criança (LGPD, art. 14) | Consentimento dado pelo responsável legal |

### Remoção da religião

A ficha em papel tinha o campo **religião**. Ele **foi removido**: é dado sensível (LGPD, art. 5º, II) e não é necessário para o atendimento, o que contraria o princípio da **necessidade** (art. 6º, III). Por isso não existe coluna de religião no schema, nem campo no formulário ou no CSV.

## Histórico: do enum `Programa` à tabela `programa` (#45)

Até dezembro de 2026, o programa era um enum (`MULHERES`, `FAMILIAS`, `MAIS_50`) e havia a tabela `limite_vagas`. A troca foi feita em duas migrações, para publicar sem quebrar o site:

1. `20261203100000_programas_tabela` (aditiva, antes do deploy): cria `programa` com os 5 programas iniciais (SCFV ← `FAMILIAS`, Decolagem ← `MULHERES`, 50+ desativado ← `MAIS_50`, Famílias e Programa do Leite), cria as colunas `programaId` (nulas), preenche-as a partir do enum, cria índices e chaves estrangeiras e torna o enum opcional. Um gatilho provisório mantém enum e `programaId` em sincronia enquanto o código antigo e o novo podem estar no ar ao mesmo tempo.
2. `20261203110000_remove_enum_programa` (destrutiva, depois do deploy): remove o gatilho, torna `programaId` obrigatório e apaga as colunas do enum, o tipo `Programa` e a tabela `limite_vagas`.

