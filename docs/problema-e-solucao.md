# Problema e solução

## Contexto

A **Associação Janela para o Futuro** é uma ONG de Taboão da Serra/SP. Ela atende vários públicos, chamados de programas no sistema. Os programas são abertos: o administrador cria, renomeia e desativa quantos quiser (decisão da ONG, dezembro de 2026). Os iniciais são:

- **SCFV** (Serviço de Convivência e Fortalecimento de Vínculos): crianças de 6 a 11 anos e 11 meses, nos turnos da manhã e da tarde.
- **Decolagem**: mulheres, em parceria com a **Gerando Falcões**.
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

O formulário **não é público**. Ele só é aberto por um link único, enviado depois da triagem. O fluxo:

```mermaid
flowchart TD
    A["Interesse: pessoa entra em contato<br/>(site, WhatsApp, indicação, presencial)"] --> B["Equipe registra o interessado na Triagem"]
    B --> C{"Estudo de território:<br/>mora na área atendida?"}
    C -->|"Não"| D["Fora da área / Recusada"]
    C -->|"Sem vaga agora"| E["Lista de espera"]
    C -->|"Sim"| F["Triagem aprovada"]
    F --> G["Painel gera convite:<br/>link único, vale 7 dias"]
    G --> H["Equipe envia o link pelo WhatsApp"]
    H --> I["Pessoa preenche a ficha digital<br/>em 6 etapas, no celular"]
    I --> J["Aceita os termos:<br/>condicionalidades, dados sensíveis, uso de imagem"]
    J --> K["Cadastro criado + pré-inscrição"]
    K --> L["Equipe revisa no painel"]
    L --> M["Aprova a inscrição<br/>(SCFV: escolhe o turno)"]
    M --> N["Decolagem: resumo para lançar<br/>no sistema da Gerando Falcões"]
    M --> O["Exportação CSV (administrador)"]
```

As seis etapas da ficha são: **Identificação**, **Família e rede de apoio**, **Situação socioeconômica**, **Documentos**, **Convivência e saúde** e **Revisão e envio** (onde ficam os termos).

A equipe também pode **cadastrar a pessoa diretamente pelo painel** (por exemplo, durante um atendimento presencial). Nesse caso a origem do cadastro é "painel", e não "convite".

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
| Observações técnicas de vulnerabilidade | #10 |
| Exportação em CSV | #12 |
| Resumo da ficha para a Gerando Falcões | #13 |
| Listas configuráveis de CRAS, UBS e bairros | #14 |
| Política de privacidade | #15 |

### Trabalhos futuros (ainda não existem no sistema)

| Issue | Ideia |
|---|---|
| #18 | Formulário curto de interesse no site da ONG (hoje a triagem é registrada pela equipe) |
| #19 | Indicador de criticidade de vulnerabilidade social |
| #20 | Importação de planilha da Gerando Falcões |
| #21 | Impressão da ficha e dos termos em PDF |

### Pendências de processo (não são funcionalidades)

- #1: dúvidas da ficha para a ONG confirmar.
- #2: publicar o sistema (Vercel + Neon).
- #11: validar o sistema com a ONG.
- #16: documentação e relatório (esta pasta é a parte técnica).
- #17: pedir o subdomínio `cadastro.janelaparaofuturo.org.br`.
