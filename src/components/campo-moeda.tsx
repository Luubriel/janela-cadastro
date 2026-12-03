"use client";

import { centavosParaMoeda, reaisParaMoeda, soDigitos } from "@/lib/mascaras";

/**
 * Campo de valor em reais, como em app de banco: os dígitos entram pelos centavos
 * ("2" -> R$ 0,02, "250000" -> R$ 2.500,00). O valor guardado é "2.500,00" (sem o "R$"),
 * que `parseMoeda` aceita; vazio continua "" (opcional = null no servidor).
 *
 * Colar um valor completo lê o texto como reais: "1.500,00", "1500,00", "R$ 1.500,00" e
 * "1500" viram R$ 1.500,00 (sem vírgula, o número colado são reais inteiros, não centavos).
 * Texto colado que não é um valor em reais é ignorado.
 */
export function CampoMoeda({
  value,
  onChange,
  id,
  name,
  className = "campo",
}: {
  value: string;
  onChange: (valor: string) => void;
  id?: string;
  name?: string;
  className?: string;
}) {
  // O valor salvo pode vir em outro formato ("1500,00" da ficha); mostra sempre com milhar.
  const atual = reaisParaMoeda(value) ?? centavosParaMoeda(value);
  const exibido = atual ? `R$ ${atual}` : "";

  return (
    <input
      id={id}
      name={name}
      inputMode="numeric"
      autoComplete="off"
      placeholder="R$ 0,00"
      value={exibido}
      onChange={(e) => {
        const texto = e.target.value;
        const novo = centavosParaMoeda(texto);
        // Digitar "0" num campo vazio mostra R$ 0,00 (renda zero é uma resposta); apagar até zero esvazia.
        const inseriu = texto.length > exibido.length;
        onChange(novo === "" && inseriu && soDigitos(texto) !== "" ? "0,00" : novo);
      }}
      onPaste={(e) => {
        e.preventDefault();
        const colado = reaisParaMoeda(e.clipboardData.getData("text"));
        if (colado !== null) onChange(colado);
      }}
      className={className}
    />
  );
}
