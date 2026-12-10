# Problema e solução

## Contexto

A **Associação Janela para o Futuro** é uma ONG de Taboão da Serra/SP. Ela atende vários públicos, chamados de programas no sistema. Os programas são abertos: o administrador cria, renomeia e desativa quantos quiser (decisão da ONG, dezembro de 2026). Os iniciais são:

- **SCFV** (Serviço de Convivência e Fortalecimento de Vínculos): crianças de 6 a 11 anos e 11 meses, nos turnos da manhã e da tarde.
- **Decolagem**: em parceria com a **Gerando Falcões**. Na ONG participam mulheres e homens; na Gerando Falcões, só mulheres.
- **Famílias**: cadastro geral, para quem fica sem programa se outro encerrar.
- **Programa do Leite**.
- **50+**: pessoas com 50 anos ou mais (desativado; só volta a ser divulgado em 2027).

## O problema

- Os cadastros (por exemplo, do SCFV e do 50+) eram feitos em **fichas de papel**: difíceis de buscar, de somar e de proteger.
- Os cadastros das **mulheres** do Decolagem ficavam **apenas no sistema da Gerando Falcões**. Se a parceria acabasse, a ONG perderia os dados das pessoas que atende.
- Não havia uma contagem simples de atendidos por programa e turno nem registro de quem autorizou o uso de dados e de imagem.

## Objetivos

1. Ter um **cadastro próprio**, que seja a fonte oficial dos dados da ONG.
2. Digitalizar a ficha em papel, em um formulário que a pessoa preenche **no próprio celular**.
3. Saber quantos **atendidos ativos** há por programa e, no SCFV, por turno.
4. Registrar **consentimentos** (LGPD e ECA) e proteger dados sensíveis.
5. Permitir **exportar** os dados e preparar o lançamento manual na Gerando Falcões.

## A solução

**Todo cadastro passa pela triagem.** A triagem é curta e pode ser feita a distância, pelo próprio interessado; a ficha completa só abre depois da triagem aprovada, no atendimento com a equipe ou por um link único. O fluxo:

```mermaid
flowchart TD
    A["Interesse: site, rede social, placa,<br/>WhatsApp, indicação, presencial"] --> B1["Pessoa preenche o formulário<br/>público de triagem (/triagem)"]
    A --> B2["Equipe registra o interessado na Triagem"]
    B1 --> C{"Fila por ordem de chegada:<br/>resultado da triagem"}
    B2 --> C
    C -->|"Não"| D["Fora da área / Recusada"]
    C -->|"Agora não"| E["Lista de espera"]
    C -->|"Sim"| F["Triagem aprovada"]
    F --> G1["Preencher cadastro agora<br/>(modo entrevista, com a equipe)"]
    F --> G2["Enviar link da ficha:<br/>link único, vale 7 dias, pelo WhatsApp"]
    G2 --> I["Responsável preenche a ficha<br/>no celular"]
    G1 --> K["Cadastro criado (um por triagem),<br/>com os termos aceitos"]
    I --> K
    K --> L["Equipe inscreve a família nos programas<br/>(SCFV: cada criança)"]
    L --> M["Inscreve no programa<br/>(SCFV: escolhe o turno)"]
    M --> N["Decolagem: resumo para lançar<br/>no sistema da Gerando Falcões"]
    M --> O["Exportação CSV (administrador)"]
```

As seis etapas da ficha são: **Identificação**, **Família e rede de apoio**, **Situação socioeconômica**, **Documentos**, **Convivência e saúde** e **Revisão e envio** (onde ficam os termos).

Quando a equipe preenche a ficha junto com a pessoa ("Preencher cadastro agora"), a origem do cadastro é "painel", e não "convite". Não existe cadastro sem triagem.

## Escopo do MVP x trabalhos futuros

### Entregue no MVP

| Funcionalidade | Issue |
|---|---|
| Modelo de dados, login e painel inicial | base do projeto |
| Gestão de usuários da equipe (administrador) | #3 |
| Triagem de interessados | #4 |
| Convite com link único e validade | #5 |
| Formulário de cadastro em 6 etapas | #6 |
| Termos e consentimentos | #7 |
| Lista de cadastros com busca e filtros | #8 |
| Ficha do atendido e inscrição | #9 |
| Programas configuráveis, sem limite de vagas | #45 |
| Triagem a distância (formulário público), sem programa e com localização | #46 |
| Observações técnicas de vulnerabilidade | #10 |
| Exportação em CSV | #12 |
| Resumo da ficha para a Gerando Falcões | #13 |
| Listas configuráveis de CRAS e UBS | #14 |
| Política de privacidade | #15 |

### Trabalhos futuros (ainda não existem no sistema)

| Issue | Ideia |
|---|---|
| — | Selo para as ruas do Sítio das Madres, quando a ONG enviar o mapeamento (#46) |
| #19 | Indicador de criticidade de vulnerabilidade social |
| #20 | Importação de planilha da Gerando Falcões |
| #21 | Impressão da ficha e dos termos em PDF |

### Pendências de processo (não são funcionalidades)

- #1: dúvidas da ficha para a ONG confirmar.
- #2: publicar o sistema (Vercel + Neon).
- #11: validar o sistema com a ONG.
- #16: documentação e relatório (esta pasta é a parte técnica).
- #17: pedir o subdomínio `cadastro.janelaparaofuturo.org.br`.
