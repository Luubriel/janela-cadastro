"use client";

import { useRef, useState } from "react";
import { mascaraCep, soDigitos } from "@/lib/mascaras";

/**
 * CEP com busca no ViaCEP (pelo navegador; só o CEP é enviado) que preenche cidade e bairro. Os dois
 * continuam editáveis: o CEP pode faltar, estar errado ou ser de um bairro com outro nome no dia a dia.
 */
export function CamposLocalizacao({
  inicial,
  cidadeObrigatoria = false,
}: {
  inicial?: { cep?: string | null; cidade?: string | null; bairro?: string | null };
  cidadeObrigatoria?: boolean;
}) {
  const [cep, setCep] = useState(inicial?.cep ?? "");
  const [cidade, setCidade] = useState(inicial?.cidade ?? "");
  const [bairro, setBairro] = useState(inicial?.bairro ?? "");
  const [aviso, setAviso] = useState<"" | "buscando" | "erro" | "inexistente">("");
  const cepAtual = useRef("");

  async function mudarCep(valor: string) {
    const mascarado = mascaraCep(valor);
    setCep(mascarado);
    const digitos = soDigitos(mascarado);
    cepAtual.current = digitos;
    if (digitos.length !== 8) {
      setAviso("");
      return;
    }
    setAviso("buscando");
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
      if (!resp.ok) throw new Error("falha");
      const j = (await resp.json()) as { erro?: boolean | string; bairro?: string; localidade?: string };
      if (cepAtual.current !== digitos) return; // o CEP mudou enquanto buscava
      if (j.erro) {
        setAviso("inexistente");
        return;
      }
      setCidade(j.localidade ?? "");
      setBairro(j.bairro ?? "");
      setAviso("");
    } catch {
      if (cepAtual.current === digitos) setAviso("erro");
    }
  }

  return (
    <>
      <label className="flex flex-col gap-1 text-sm font-medium">
        CEP (opcional)
        <input
          name="cep"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={cep}
          onChange={(e) => mudarCep(e.target.value)}
          className="campo"
        />
        <span aria-live="polite" className="text-xs font-normal text-gray-600">
          {aviso === "buscando" && "Buscando o endereço..."}
          {aviso === "inexistente" && "CEP não encontrado. Confira ou preencha cidade e bairro à mão."}
          {aviso === "erro" && "Não deu para buscar o CEP agora. Preencha cidade e bairro à mão."}
        </span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {cidadeObrigatoria ? "Cidade" : "Cidade (opcional)"}
        <input
          name="cidade"
          required={cidadeObrigatoria}
          autoComplete="address-level2"
          maxLength={80}
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
          className="campo"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Bairro (opcional)
        <input
          name="bairro"
          autoComplete="address-level3"
          maxLength={80}
          value={bairro}
          onChange={(e) => setBairro(e.target.value)}
          className="campo"
        />
      </label>
    </>
  );
}
