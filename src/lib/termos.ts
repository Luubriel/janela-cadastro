// Textos e versão dos termos exibidos na etapa 6 do cadastro.
// Ao mudar qualquer texto, aumente a versão: cada Consentimento guarda a versão aceita.

export const VERSAO_TERMOS = "2026-12-v2";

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
    "Para atender melhor, a Associação pode guardar dados pessoais sensíveis: saúde (problema de saúde), deficiência, etnia e identidade de gênero. Eles são tratados com base no seu consentimento (LGPD, art. 11), usados só no atendimento e no acompanhamento do programa, e ficam com acesso restrito à equipe. Você pode pedir a correção ou a exclusão a qualquer momento. Há uma exceção: a condição de saúde ou alergia das crianças que participam das atividades é guardada mesmo sem este consentimento, para proteger a vida e a segurança delas (LGPD, art. 11, II, \"e\", e art. 14).",
  aviso:
    "Se você não aceitar, esses campos não serão salvos (mesmo que já tenham sido preenchidos). A condição de saúde ou alergia da criança continua registrada, por segurança. O cadastro segue normalmente.",
  aceite: "Aceito que a Associação guarde meus dados sensíveis.",
  recusa: "Não aceito",
};

// Uma resposta só, obrigatória (Sim/Não), dada pelo responsável e válida também para as crianças
// participantes cadastradas na composição familiar (#44). Revogar na ficha do responsável vale para todas.
export const USO_IMAGEM = {
  titulo: "Uso de imagem",
  texto:
    "Autorizo a Associação Janela para o Futuro a usar fotos e vídeos meus e das crianças e adolescentes sob minha responsabilidade que participam das atividades (como pai, mãe ou responsável legal) em suas redes sociais, site e materiais de divulgação, sem fins comerciais (ECA e LGPD, art. 14). A resposta é obrigatória, mas autorizar ou não, não muda o atendimento, e a autorização pode ser retirada a qualquer momento.",
};

export const ROTULO_NOME_ACEITE = "Nome do(a) responsável que está aceitando";

// Política de privacidade (/privacidade). Ao mudar o texto da página, aumente a versão e a data.
export const VERSAO_POLITICA = "2026-12-v6";
export const DATA_POLITICA = "10/12/2026";
