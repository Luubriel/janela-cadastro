"use client";

import { useActionState } from "react";
import type { Programa, Turno } from "@/generated/prisma/enums";
import { ROTULO_PROGRAMA, ROTULO_TURNO } from "@/lib/rotulos";
import { copiarLimites, salvarLimite } from "./actions";

function Mensagens({ estado }: { estado: { erro?: string; sucesso?: string } | undefined }) {
  return (
    <>
      {estado?.erro && (
        <p role="alert" className="basis-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      {estado?.sucesso && (
        <p role="status" className="basis-full text-sm text-sucesso-800">
          {estado.sucesso}
        </p>
      )}
    </>
  );
}

/** Linha de um limite já cadastrado: só o número de vagas muda. */
export function LinhaLimite({
  programa,
  ano,
  turno,
  vagas,
  ocupadas,
}: {
  programa: Programa;
  ano: number;
  turno: Turno | null;
  vagas: number;
  ocupadas: number;
}) {
  const [estado, acao, salvando] = useActionState(salvarLimite, undefined);
  const nome = `${ROTULO_PROGRAMA[programa]} ${ano}${turno ? ` · ${ROTULO_TURNO[turno].toLowerCase()}` : ""}`;
  return (
    <li className="px-4 py-3">
      <form action={acao} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="programa" value={programa} />
        <input type="hidden" name="ano" value={ano} />
        <input type="hidden" name="turno" value={turno ?? ""} />
        <div className="min-w-48 flex-1">
          <p className="font-medium">{nome}</p>
          <p className="text-sm text-gray-600">
            {ocupadas} {ocupadas === 1 ? "vaga ativa ocupada" : "vagas ativas ocupadas"}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          Vagas
          <input
            name="vagas"
            type="number"
            min={0}
            max={9999}
            defaultValue={vagas}
            required
            aria-label={`Vagas: ${nome}`}
            className="campo !w-24"
          />
        </label>
        <button type="submit" disabled={salvando} className="botao-primario">
          {salvando ? "Salvando..." : "Salvar"}
        </button>
        <Mensagens estado={estado} />
      </form>
    </li>
  );
}

export function FormularioNovoLimite({ anoAtual }: { anoAtual: number }) {
  const [estado, acao, salvando] = useActionState(salvarLimite, undefined);
  return (
    <form action={acao} className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Programa
        <select name="programa" defaultValue="" required className="campo font-normal">
          <option value="" disabled>
            Escolha...
          </option>
          {(Object.keys(ROTULO_PROGRAMA) as Programa[]).map((p) => (
            <option key={p} value={p}>
              {ROTULO_PROGRAMA[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Ano
        <input name="ano" type="number" min={2020} max={2100} defaultValue={anoAtual} required className="campo !w-24 font-normal" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Turno (só Famílias)
        <select name="turno" defaultValue="" className="campo font-normal">
          <option value="">Sem turno</option>
          {(Object.keys(ROTULO_TURNO) as Turno[]).map((t) => (
            <option key={t} value={t}>
              {ROTULO_TURNO[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Vagas
        <input name="vagas" type="number" min={0} max={9999} required className="campo !w-24 font-normal" />
      </label>
      <button type="submit" disabled={salvando} className="botao-primario">
        {salvando ? "Salvando..." : "Salvar limite"}
      </button>
      <Mensagens estado={estado} />
    </form>
  );
}

export function BotaoCopiarLimites({ origem, destino }: { origem: number; destino: number }) {
  const [estado, acao, copiando] = useActionState(copiarLimites, undefined);
  return (
    <form action={acao} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="origem" value={origem} />
      <input type="hidden" name="destino" value={destino} />
      <button type="submit" disabled={copiando} className="botao-primario">
        {copiando ? "Copiando..." : `Copiar limites de ${origem} para ${destino}`}
      </button>
      <Mensagens estado={estado} />
    </form>
  );
}
