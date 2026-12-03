"use client";

import { useActionState, useState } from "react";
import { CamposLocalizacao } from "@/components/campos-localizacao";
import { mascaraTelefone } from "@/lib/mascaras";
import { ROTULO_ORIGEM } from "@/lib/rotulos";
import { CAMPO_ISCA, MAX_MOTIVO, ORIGENS } from "@/lib/triagem";
import { enviarTriagemPublica } from "./actions";

export function FormularioTriagemPublica() {
  const [estado, acao, enviando] = useActionState(enviarTriagemPublica, undefined);
  const v = estado?.valores;
  const [telefone, setTelefone] = useState(v?.telefone ?? "");

  if (estado?.enviado) {
    return (
      <div role="status" className="py-4 text-center">
        <p className="text-3xl" aria-hidden>
          ✓
        </p>
        <h2 className="mt-2 text-2xl font-semibold">Recebemos seu contato.</h2>
        <p className="mt-3 text-gray-700">A equipe vai falar com você pelo WhatsApp.</p>
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col gap-5">
      <p className="rounded-xl bg-marca-50 px-4 py-3 text-marca-800">
        Agora pedimos só estes dados. O cadastro completo da família é feito depois, com a equipe.
      </p>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Seu nome
        <input name="nome" required maxLength={120} autoComplete="name" defaultValue={v?.nome} className="campo" />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Telefone (WhatsApp)
        <input
          name="telefone"
          type="tel"
          inputMode="numeric"
          required
          autoComplete="tel-national"
          placeholder="(11) 91234-5678"
          value={telefone}
          onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
          className="campo"
        />
      </label>

      <CamposLocalizacao inicial={v} cidadeObrigatoria />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Como conheceu a ONG?
        <select name="origem" required defaultValue={v?.origem ?? ""} className="campo">
          <option value="" disabled>
            Selecione...
          </option>
          {ORIGENS.map((o) => (
            <option key={o} value={o}>
              {ROTULO_ORIGEM[o]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Conte em poucas palavras o que você procura (opcional)
        <textarea name="motivo" rows={3} maxLength={MAX_MOTIVO} defaultValue={v?.motivo} className="campo" />
        <span className="text-xs font-normal text-gray-600">
          Não precisa contar detalhes da sua vida aqui: isso é conversado com a equipe.
        </span>
      </label>

      {/* Campo-isca: fora da tela e fora do teclado e do leitor de tela. Quem preenche é robô. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Não preencha este campo
          <input name={CAMPO_ISCA} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}

      <button type="submit" disabled={enviando} className="botao-primario">
        {enviando ? "Enviando..." : "Enviar"}
      </button>
    </form>
  );
}
