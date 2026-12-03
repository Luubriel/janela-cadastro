// Textos e versão dos termos exibidos na etapa 6 do cadastro.
// Ao mudar qualquer texto, aumente a versão: cada Consentimento guarda a versão aceita.

export const VERSAO_TERMOS = "2026-11-v1";

// O termo de condicionalidades vale igual para todos os programas (resposta da ONG, visita de 27/11/2026).
export const CONDICIONALIDADES = {
  introducao:
    "Declaro ter sido devidamente orientado(a) sobre as condicionalidades para o atendimento na Associação Janela para o Futuro:",
  itens: [
    "comparecer aos atendimentos;",
    "participar dos grupos destinados ao atendido;",
    "participar do grupo de responsáveis;",
    "estar inserido na rede regular de ensino.",
  ],
  conclusao: "Comprometo-me a colaborar no cumprimento das condicionalidades acima.",
  aceite: "Li e aceito o termo de condicionalidades.",
};

export const DADOS_SENSIVEIS = {
  titulo: "Dados sensíveis",
  texto:
    "Para atender melhor, a Associação pode guardar dados pessoais sensíveis: saúde (problema de saúde), deficiência, etnia e identidade de gênero. Eles são tratados com base no seu consentimento (LGPD, art. 11), usados só no atendimento e no acompanhamento do programa, e ficam com acesso restrito à equipe. Você pode pedir a correção ou a exclusão a qualquer momento.",
  aviso:
    "Se você não aceitar, esses campos não serão salvos (mesmo que já tenham sido preenchidos). O cadastro segue normalmente.",
  aceite: "Aceito que a Associação guarde meus dados sensíveis.",
  recusa: "Não aceito",
};

export const USO_IMAGEM = {
  titulo: "Uso de imagem",
  texto:
    "Autorizo a Associação Janela para o Futuro a usar fotos e vídeos em suas redes sociais, site e materiais de divulgação, sem fins comerciais (ECA e LGPD, art. 14). Esta autorização é opcional, não afeta o atendimento e pode ser retirada a qualquer momento.",
  // SCFV: a ficha é da criança, então quem autoriza é o responsável legal.
  textoCrianca:
    "O(a) atendido(a) é criança ou adolescente: quem autoriza é o pai, a mãe ou o responsável legal. Autorizo a Associação Janela para o Futuro a usar fotos e vídeos do(a) atendido(a) em suas redes sociais, site e materiais de divulgação, sem fins comerciais (ECA e LGPD, art. 14). Esta autorização é opcional, não afeta o atendimento e pode ser retirada a qualquer momento.",
};

export const ROTULO_NOME_ACEITE = {
  padrao: "Nome de quem está aceitando",
  crianca: "Nome do(a) responsável que está aceitando",
};

// Política de privacidade (/privacidade). Ao mudar o texto da página, aumente a versão e a data.
export const VERSAO_POLITICA = "2026-11-v3";
export const DATA_POLITICA = "26/11/2026";
