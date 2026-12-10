"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Modal } from "@/components/modal";
import { SeloSitioDasMadres } from "@/components/selo-sitio-das-madres";
import type { StatusTriagem } from "@/generated/prisma/enums";
import { ROTULO_ORIGEM, ROTULO_STATUS_TRIAGEM } from "@/lib/rotulos";
import { avaliarTriagem, type EstadoTriagem } from "./actions";
import { BotaoConvite } from "./botao-convite";
import { type DadosTriagem, FormularioTriagem } from "./formulario-triagem";

export type ItemTriagem = DadosTriagem & {
  status: StatusTriagem;
  observacao: string | null;
  criadoEm: string; // já formatado no servidor
  avaliadoEm: string | null;
  avaliadoPor: string | null;
  enviadaPeloSite: boolean;
  /** "Taboão da Serra · bairro", só a cidade, ou null (ver src/lib/localizacao.ts). */
  localizacao: string | null;
  sitioDasMadres: boolean;
  /** Cadastro gerado a partir desta triagem (no máximo um). */
  pessoaId: string | null;
  convite: { situacao: "ENVIADO" | "EXPIRADO" | "USADO"; validoAte: string } | null;
};

type Resultado = Exclude<StatusTriagem, "PENDENTE">;

const ROTULO_CONVITE = {
  ENVIADO: "enviado, válido até",
  EXPIRADO: "expirado em",
  USADO: "usado em",
} as const;

const COR_STATUS: Record<StatusTriagem, string> = {
  PENDENTE: "bg-amber-100 text-amber-800",
  APROVADA: "bg-sucesso-100 text-sucesso-800",
  FORA_DA_AREA: "bg-gray-200 text-gray-700",
  LISTA_ESPERA: "bg-marca-100 text-marca-800",
  RECUSADA: "bg-red-100 text-red-800",
};

// Botões de resultado (#46): o rótulo é a ação; o modal confirma e recebe a observação.
const ACOES: { status: Resultado; rotulo: string; classe: string; titulo: string; texto: string }[] = [
  {
    status: "APROVADA",
    rotulo: "Aprovar",
    classe: "botao-primario",
    titulo: "Aprovar triagem",
    texto:
      "Depois de aprovar, escolha o caminho do cadastro: preencher agora com a pessoa (modo entrevista) ou enviar o link da ficha pelo WhatsApp.",
  },
  {
    status: "LISTA_ESPERA",
    rotulo: "Lista de espera",
    classe: "botao-secundario",
    titulo: "Colocar na lista de espera",
    texto: "A pessoa fica na lista de espera e pode ser aprovada depois.",
  },
  {
    status: "FORA_DA_AREA",
    rotulo: "Fora da área",
    classe: "botao-secundario",
    titulo: "Marcar como fora da área",
    texto: "Use quando a pessoa mora fora da área atendida pela ONG. Se havia link da ficha não usado, ele deixa de valer.",
  },
  {
    status: "RECUSADA",
    rotulo: "Recusar",
    classe: "botao-perigo",
    titulo: "Recusar triagem",
    texto: "Registre o motivo na observação. Se havia link da ficha não usado, ele deixa de valer.",
  },
];

export function ItemTriagemLinha({ item }: { item: ItemTriagem }) {
  const [modal, setModal] = useState<"editar" | Resultado | null>(null);
  const fechar = () => setModal(null);
  const acao = ACOES.find((a) => a.status === modal);
  const concluido = item.pessoaId !== null;

  return (
    <li className="flex flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="font-medium">{item.nome}</p>
          <p className="text-sm text-gray-700">
            {item.telefone}
            {item.localizacao && ` · ${item.localizacao}`}
          </p>
          <p className="text-sm text-gray-600">
            Como conheceu: {ROTULO_ORIGEM[item.origem]}
            {item.enviadaPeloSite && " · pelo formulário do site"} · chegou em {item.criadoEm}
          </p>
          {item.motivo && <p className="text-sm text-gray-700">“{item.motivo}”</p>}
          {item.status !== "PENDENTE" && (
            <p className="text-sm text-gray-600">
              Avaliada{item.avaliadoPor && ` por ${item.avaliadoPor}`}
              {item.avaliadoEm && ` em ${item.avaliadoEm}`}
              {item.observacao && <> — {item.observacao}</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COR_STATUS[item.status]}`}>
            {ROTULO_STATUS_TRIAGEM[item.status]}
          </span>
          {item.sitioDasMadres && <SeloSitioDasMadres />}
          {concluido && (
            <span className="rounded-full bg-sucesso-800 px-2.5 py-0.5 text-xs font-medium text-white">
              Cadastro concluído
            </span>
          )}
        </div>
      </div>

      {concluido ? (
        <p className="text-sm">
          <Link href={`/painel/cadastros/${item.pessoaId}`} className="font-medium text-marca-700 underline">
            Abrir a ficha
          </Link>
        </p>
      ) : (
        <>
          {item.status === "APROVADA" && (
            <div className="flex flex-col gap-3 rounded-lg border border-sucesso-200 bg-sucesso-50 p-3">
              <p className="text-sm font-medium text-sucesso-900">Próximo passo: o cadastro da família.</p>
              <div className="flex flex-wrap items-start gap-3">
                <Link href={`/painel/triagem/${item.id}/cadastro`} className="botao-primario">
                  Preencher cadastro agora
                </Link>
                <BotaoConvite triagemId={item.id} jaTemConvite={item.convite !== null} />
              </div>
              <p className="text-sm text-gray-700">
                Link da ficha:{" "}
                {item.convite ? `${ROTULO_CONVITE[item.convite.situacao]} ${item.convite.validoAte}` : "nenhum enviado"}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2" role="group" aria-label={`Ações da triagem de ${item.nome}`}>
            {item.status === "PENDENTE" && (
              <button type="button" onClick={() => setModal("editar")} className="botao-secundario">
                Corrigir dados
              </button>
            )}
            {ACOES.filter((a) => a.status !== item.status).map((a) => (
              <button key={a.status} type="button" onClick={() => setModal(a.status)} className={a.classe}>
                {a.rotulo}
              </button>
            ))}
          </div>
        </>
      )}

      {modal === "editar" && (
        <Modal titulo={`Corrigir dados de ${item.nome}`} aoFechar={fechar}>
          <FormularioTriagem triagem={item} aoConcluir={fechar} />
        </Modal>
      )}
      {acao && (
        <Modal titulo={`${acao.titulo}: ${item.nome}`} aoFechar={fechar}>
          <FormularioResultado item={item} status={acao.status} texto={acao.texto} rotulo={acao.rotulo} aoConcluir={fechar} />
        </Modal>
      )}
    </li>
  );
}

function FormularioResultado({
  item,
  status,
  texto,
  rotulo,
  aoConcluir,
}: {
  item: ItemTriagem;
  status: Resultado;
  texto: string;
  rotulo: string;
  aoConcluir: () => void;
}) {
  const acaoComRetorno = async (estado: EstadoTriagem, formData: FormData) => {
    const resultado = await avaliarTriagem(estado, formData);
    if (resultado?.sucesso) aoConcluir();
    return resultado;
  };
  const [estado, acao, enviando] = useActionState(acaoComRetorno, undefined);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="status" value={status} />
      <p className="text-gray-700">{texto}</p>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Observação (opcional)
        <textarea
          name="observacao"
          rows={3}
          maxLength={1000}
          defaultValue={estado?.valores?.observacao ?? item.observacao ?? ""}
          className="campo"
        />
      </label>
      {estado?.erro && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {estado.erro}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={enviando} className={status === "RECUSADA" ? "botao-perigo" : "botao-primario"}>
          {enviando ? "Salvando..." : `Confirmar: ${rotulo}`}
        </button>
        <button type="button" onClick={aoConcluir} className="botao-secundario">
          Cancelar
        </button>
      </div>
    </form>
  );
}
