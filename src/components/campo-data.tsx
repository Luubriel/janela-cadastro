"use client";

import { useId, useState } from "react";
import { calcularIdade, dataValida, hojeISO } from "@/lib/cadastro";

/** "15032017" -> "15/03/2017" (só dígitos, no máximo 8, barras automáticas; funciona ao colar). */
export function mascararData(texto: string) {
  const d = texto.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function isoParaTexto(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** "" se vazio; "aaaa-mm-dd" se completo e válido; INVALIDA se incompleto ou inexistente/futuro. */
const INVALIDA = "invalida";
function textoParaIso(texto: string) {
  if (texto === "") return "";
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return INVALIDA;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return dataValida(iso) ? iso : INVALIDA;
}

function mensagemErro(texto: string) {
  if (texto.length < 10) return null; // ainda digitando
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  if (dataValida(iso)) return null;
  const [a, mes, dia] = [Number(m[3]), Number(m[2]), Number(m[1])];
  const d = new Date(Date.UTC(a, mes - 1, dia));
  const existe = d.getUTCFullYear() === a && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
  if (!existe || a < 1900) return "Essa data não existe. Confira o dia e o mês.";
  return "A data não pode ser no futuro.";
}

/**
 * Campo de data digitada como dd/mm/aaaa (sem calendário). O valor trocado com o formulário é ISO (aaaa-mm-dd);
 * enquanto estiver incompleto ou inválido, o valor é "invalida" para a validação do formulário acusar o erro.
 */
export function CampoData({
  value,
  defaultValue = "",
  onChange,
  name,
  nascimento = false,
  botaoHoje = false,
  required,
  className = "campo",
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (iso: string) => void;
  /** Se informado, envia o valor ISO num input oculto com este nome. */
  name?: string;
  nascimento?: boolean;
  botaoHoje?: boolean;
  required?: boolean;
  className?: string;
}) {
  const idMsg = useId();
  const [texto, setTexto] = useState(() => isoParaTexto(value ?? defaultValue));

  // Valor trocado de fora (ex.: edição carregada): atualiza o texto só se divergir do que a pessoa digitou.
  const [valorAnterior, setValorAnterior] = useState(value);
  if (value !== valorAnterior) {
    setValorAnterior(value);
    if (value !== undefined && value !== textoParaIso(texto)) setTexto(isoParaTexto(value));
  }

  const iso = textoParaIso(texto);
  const erro = mensagemErro(texto);
  const idade = nascimento && iso !== "" && iso !== INVALIDA ? calcularIdade(iso) : null;

  function mudar(novo: string) {
    setTexto(novo);
    onChange?.(textoParaIso(novo));
  }

  return (
    <>
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          autoComplete={nascimento ? "bday" : "off"}
          placeholder="dd/mm/aaaa"
          maxLength={10}
          value={texto}
          required={required}
          onChange={(e) => mudar(mascararData(e.target.value))}
          aria-invalid={erro ? true : undefined}
          aria-describedby={idMsg}
          className={`${className} min-w-0 flex-1`}
        />
        {botaoHoje && (
          <button
            type="button"
            onClick={() => mudar(isoParaTexto(hojeISO()))}
            className="rounded-md border border-gray-500 bg-white px-4 text-sm font-semibold hover:bg-gray-50"
          >
            Hoje
          </button>
        )}
      </div>
      {name && <input type="hidden" name={name} value={iso === INVALIDA ? "" : iso} />}
      <span id={idMsg} aria-live="polite" className={`text-sm font-normal ${erro ? "text-red-700" : "text-gray-600"}`}>
        {erro ?? (idade !== null ? `Idade: ${idade} ${idade === 1 ? "ano" : "anos"}` : null)}
      </span>
    </>
  );
}
