/**
 * Resumo seguro de um erro para o log do servidor (auditoria S-17): só o tipo, o código e uma mensagem
 * curta. Nunca o objeto inteiro: erros do Prisma costumam trazer os argumentos da consulta (dados pessoais).
 */
export function erroParaLog(e: unknown): string {
  if (typeof e !== "object" || e === null) return "erro desconhecido";
  const { name, code, message } = e as { name?: unknown; code?: unknown; message?: unknown };
  // Mensagens do Prisma incluem o trecho de código com os valores; fica só a última linha, truncada.
  const linhas = typeof message === "string" ? message.trim().split("\n") : [];
  const resumo = (linhas[linhas.length - 1] ?? "").slice(0, 160);
  return [typeof name === "string" ? name : "Error", typeof code === "string" ? code : null, resumo]
    .filter(Boolean)
    .join(" | ");
}
