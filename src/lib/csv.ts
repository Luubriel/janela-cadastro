// Montagem de CSV que abre direto no Excel em português: UTF-8 com BOM, separador ";" e quebra CRLF.

const SEPARADOR = ";";

/** Neutraliza fórmulas (CSV injection): valores que começam com = + - @ tab ou CR ganham um apóstrofo. */
function neutralizar(valor: string) {
  return /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
}

/** Escapa um valor: entre aspas se tiver ; " ou quebra de linha, dobrando as aspas internas. */
export function celulaCsv(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return "";
  const texto = typeof valor === "number" ? String(valor).replace(".", ",") : neutralizar(valor);
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function montarCsv(cabecalho: string[], linhas: (string | number | null | undefined)[][]): string {
  const todas = [cabecalho, ...linhas].map((l) => l.map(celulaCsv).join(SEPARADOR));
  return `﻿${todas.join("\r\n")}\r\n`;
}
