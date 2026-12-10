// Folha A4 da ficha de cadastro (#21): a ficha preenchida (`dados`) ou a ficha em branco (`dados` nulo),
// geradas da mesma lista de campos do formulário (`campos-ficha.ts`). Componente de servidor, sem script.

import { Logo } from "@/components/logo";
import type { DadosCadastro, MembroForm } from "@/lib/cadastro";
import {
  CAMPO,
  CAMPOS_CRIANCA,
  COLUNAS_MEMBRO,
  type ItemFicha,
  SECAO_CONVIVENCIA,
  SECAO_DOCUMENTOS,
  SECAO_IDENTIFICACAO,
  SECAO_SAUDE,
  SECAO_SOCIOECONOMICA,
  type SecaoFicha,
} from "@/lib/campos-ficha";
import { formatarData, formatarDataHora } from "@/lib/formatar";
import { CONDICIONALIDADES, DADOS_SENSIVEIS, ROTULO_NOME_ACEITE, USO_IMAGEM, VERSAO_TERMOS } from "@/lib/termos";

type Consentimento = {
  tipo: "CONDICIONALIDADES" | "DADOS_SENSIVEIS" | "USO_IMAGEM";
  aceito: boolean;
  versaoTermo: string;
  aceitoEm: Date;
  nomeResponsavel: string;
  revogadoEm: Date | null;
};

type Props = {
  /** Ficha preenchida; nulo = ficha em branco. */
  dados: DadosCadastro | null;
  impressaEm: Date;
  impressaPor?: string;
  /** Há consentimento vigente para dados sensíveis (saúde, deficiência, gênero, etnia). */
  sensiveisAceito?: boolean;
  /** Inclui motivo da procura e observações técnicas (escolha explícita da equipe). */
  incluirSigilosos?: boolean;
  /** Último registro de cada termo. */
  consentimentos?: Consentimento[];
  inscricoes?: { pessoa: string; descricao: string }[];
  observacoes?: { texto: string; autor: string; criadoEm: Date }[];
};

const LINHAS_MEMBROS_EM_BRANCO = 8;
const LARGURA_COLUNA: Record<string, string> = { nome: "w-[38%]", parentesco: "w-[17%]", dataNascimento: "w-[17%]", trabalha: "w-[14%]" };
const CRIANCAS_EM_BRANCO = 2;

const dataBr = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
const CAMPOS_MOEDA = new Set(["rendaFamiliarTotal", "despesasMensais"]);
const CAMPOS_DATA = new Set(["dataNascimento"]);

/** Texto do valor gravado de um campo (com os rótulos das opções). */
function textoDoValor(item: ItemFicha<string>, valor: string | string[] | boolean | undefined): string {
  if (valor === undefined || typeof valor === "boolean") return "";
  if (Array.isArray(valor)) return valor.map((v) => item.opcoes?.[v] ?? v).join(", ");
  if (!valor) return "";
  if (item.opcoes) return item.opcoes[valor] ?? valor;
  if (CAMPOS_DATA.has(item.campo)) return dataBr(valor);
  if (CAMPOS_MOEDA.has(item.campo)) return `R$ ${valor}`;
  return valor;
}

export function FichaImpressa({
  dados,
  impressaEm,
  impressaPor,
  sensiveisAceito = false,
  incluirSigilosos = false,
  consentimentos = [],
  inscricoes = [],
  observacoes = [],
}: Props) {
  const emBranco = dados === null;
  const criancas = dados ? dados.membros.filter((m) => m.participa) : [];
  const termo = (tipo: Consentimento["tipo"]) => consentimentos.find((c) => c.tipo === tipo);

  return (
    <article className="folha mx-auto w-full max-w-[210mm] bg-white p-6 text-[13px] leading-snug text-gray-900 shadow-sm print:max-w-none print:p-0 print:text-[9.5pt] print:shadow-none sm:p-10">
      <header className="mb-4 flex items-center gap-4 border-b-2 border-gray-800 pb-3">
        <Logo largura={64} decorativa className="h-auto w-16" />
        <div className="flex-1">
          <p className="text-lg font-bold leading-tight">Associação Janela para o Futuro</p>
          <p className="font-semibold">Ficha de cadastro{emBranco ? " (em branco, para preencher à mão)" : ""}</p>
        </div>
        <div className="text-right text-[11px] text-gray-700 print:text-[8pt]">
          <p>Impressa em {formatarDataHora(impressaEm)}</p>
          {impressaPor && <p>por {impressaPor}</p>}
          {emBranco && <p>Termos versão {VERSAO_TERMOS}</p>}
        </div>
      </header>

      {!emBranco && incluirSigilosos && (
        <p className="mb-3 border-2 border-gray-900 px-3 py-1.5 text-center font-bold uppercase tracking-wide">
          Contém informações sigilosas: guarde em local trancado e destrua quando não precisar mais
        </p>
      )}
      {emBranco && (
        <p className="mb-3 text-[11px] text-gray-700 print:text-[8.5pt]">
          Escreva em letra de forma e marque com um X as opções. A equipe passa os dados para o sistema assim que
          houver internet.
        </p>
      )}

      <Secao secao={SECAO_IDENTIFICACAO} dados={dados} sensiveisAceito={sensiveisAceito} />

      <section className="mt-4">
        <TituloSecao>{SECAO_CONVIVENCIA.titulo}</TituloSecao>
        <p className="mb-1 break-after-avoid font-semibold">{CAMPO.membros}</p>
        <TabelaMembros membros={dados?.membros ?? null} />

        <p className="mb-1 mt-3 break-after-avoid font-semibold">Crianças que vão participar das atividades da ONG</p>
        {emBranco ? (
          Array.from({ length: CRIANCAS_EM_BRANCO }, (_, i) => <BlocoCrianca key={i} numero={i + 1} membro={null} sensiveisAceito incluirSigilosos />)
        ) : criancas.length === 0 ? (
          <p className="text-gray-700">Nenhuma criança marcada para participar.</p>
        ) : (
          criancas.map((m, i) => <BlocoCrianca
              key={i}
              numero={i + 1}
              membro={m}
              sensiveisAceito={sensiveisAceito}
              incluirSigilosos={incluirSigilosos}
            />)
        )}

        <Itens itens={SECAO_CONVIVENCIA.itens} dados={dados} sensiveisAceito={sensiveisAceito} />
      </section>

      {inscricoes.length > 0 && (
        <section className="mt-4">
          <TituloSecao>Inscrições</TituloSecao>
          <ul className="list-disc pl-5">
            {inscricoes.map((i, n) => (
              <li key={n}>
                <strong>{i.pessoa}</strong>: {i.descricao}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Secao secao={SECAO_SOCIOECONOMICA} dados={dados} sensiveisAceito={sensiveisAceito} />
      <Secao secao={SECAO_DOCUMENTOS} dados={dados} sensiveisAceito={sensiveisAceito} />
      <Secao secao={SECAO_SAUDE} dados={dados} sensiveisAceito={sensiveisAceito} />

      <section className="mt-4">
        <TituloSecao>Termos</TituloSecao>
        <Termo titulo="Termo de ciência das condicionalidades" registro={termo("CONDICIONALIDADES")} emBranco={emBranco}>
          <p>{CONDICIONALIDADES.introducao}</p>
          <ul className="list-disc pl-5">
            {CONDICIONALIDADES.itens.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p>{CONDICIONALIDADES.conclusao}</p>
          {emBranco && <Caixas opcoes={[CONDICIONALIDADES.aceite]} />}
        </Termo>
        <Termo titulo={DADOS_SENSIVEIS.titulo} registro={termo("DADOS_SENSIVEIS")} emBranco={emBranco}>
          <p>{DADOS_SENSIVEIS.texto}</p>
          <p>{DADOS_SENSIVEIS.aviso}</p>
          {emBranco && <Caixas opcoes={[DADOS_SENSIVEIS.aceite, DADOS_SENSIVEIS.recusa]} />}
        </Termo>
        <Termo titulo={USO_IMAGEM.titulo} registro={termo("USO_IMAGEM")} emBranco={emBranco}>
          <p>{USO_IMAGEM.texto}</p>
          {emBranco && <Caixas opcoes={["Sim, autorizo", "Não autorizo"]} />}
        </Termo>
        {emBranco && (
          <div className="mt-2 break-inside-avoid">
            <Linha rotulo={ROTULO_NOME_ACEITE} />
          </div>
        )}
      </section>

      {incluirSigilosos && !emBranco && (
        <section className="mt-4">
          <TituloSecao>Vulnerabilidades sociofamiliares (preenchimento técnico, sigiloso)</TituloSecao>
          {observacoes.length === 0 ? (
            <p className="text-gray-700">Nenhuma observação registrada.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {observacoes.map((o, i) => (
                <li key={i} className="break-inside-avoid border-l-2 border-gray-400 pl-2">
                  <p className="text-[11px] text-gray-700 print:text-[8pt]">
                    {o.autor} · {formatarDataHora(o.criadoEm)}
                  </p>
                  <p className="whitespace-pre-wrap">{o.texto}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-8 break-inside-avoid">
        <p className="mb-10">Local e data: ______________________________, ____/____/________</p>
        <div className="grid grid-cols-2 gap-10">
          <Assinatura rotulo="Assinatura do(a) responsável" nome={dados?.nomeCompleto} />
          <Assinatura rotulo="Assinatura do(a) colaborador(a) da ONG" />
        </div>
      </section>
    </article>
  );
}

function TituloSecao({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 break-after-avoid border-b border-gray-400 pb-0.5 text-[15px] font-bold uppercase tracking-wide print:text-[10.5pt]">
      {children}
    </h2>
  );
}

function Secao({ secao, dados, sensiveisAceito }: { secao: SecaoFicha; dados: DadosCadastro | null; sensiveisAceito: boolean }) {
  return (
    <section className="mt-4">
      <TituloSecao>{secao.titulo}</TituloSecao>
      {secao.nota && <p className="mb-1 text-gray-700">{secao.nota}</p>}
      <Itens itens={secao.itens} dados={dados} sensiveisAceito={sensiveisAceito} />
    </section>
  );
}

function Itens({
  itens,
  dados,
  sensiveisAceito,
}: {
  itens: ItemFicha[];
  dados: DadosCadastro | null;
  sensiveisAceito: boolean;
}) {
  if (!dados) {
    return (
      <div className="grid grid-cols-2 gap-x-6 gap-y-2">
        {itens.map((item) => (
          <CampoEmBranco key={item.campo} item={item} />
        ))}
      </div>
    );
  }
  const visiveis = itens.filter((item) => {
    if (item.sensivel && !sensiveisAceito) return false;
    return !item.condicional || textoDoValor(item, dados[item.campo]) !== "";
  });
  const semSensiveis = !sensiveisAceito && itens.some((i) => i.sensivel);
  return (
    <dl className="grid grid-cols-3 gap-x-5 gap-y-1.5">
      {visiveis.map((item) => (
        <Valor key={item.campo} rotulo={item.rotulo} span={spanPreenchido(item)}>
          {textoDoValor(item, dados[item.campo])}
        </Valor>
      ))}
      {semSensiveis && (
        <Valor rotulo="Dados sensíveis" span={3}>
          Não registrados (sem consentimento para dados sensíveis).
        </Valor>
      )}
    </dl>
  );
}

/** Colunas (de 3) que o campo ocupa na ficha preenchida: listas na linha toda, textos longos em 2. */
const spanPreenchido = (item: ItemFicha<string>) => (item.multipla ? 3 : item.largo && !item.opcoes ? 2 : 1);
const COL_SPAN = { 1: "", 2: "col-span-2", 3: "col-span-3" } as const;

function Valor({ rotulo, span = 1, children }: { rotulo: string; span?: 1 | 2 | 3; children: string }) {
  return (
    <div className={`break-inside-avoid ${COL_SPAN[span]}`}>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-600 print:text-[7.5pt]">{rotulo}</dt>
      <dd className="min-h-[1.2em] border-b border-dotted border-gray-300">{children || "—"}</dd>
    </div>
  );
}

function CampoEmBranco({ item }: { item: ItemFicha<string> }) {
  if (item.opcoes) {
    return (
      <div className={`break-inside-avoid ${item.largo ? "col-span-2" : ""}`}>
        <p className="font-semibold">
          {item.rotulo}
          {item.multipla ? " (marque todas que se aplicam)" : ""}
        </p>
        <Caixas opcoes={Object.values(item.opcoes)} />
      </div>
    );
  }
  return (
    <div className={item.largo ? "col-span-2" : ""}>
      <Linha rotulo={item.rotulo} />
    </div>
  );
}

function Linha({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex break-inside-avoid items-end gap-2 pt-2">
      <span className="shrink-0 font-semibold">{/[?:]$/.test(rotulo) ? rotulo : `${rotulo}:`}</span>
      <span className="h-5 flex-1 border-b border-gray-700" />
    </div>
  );
}

function Caixas({ opcoes }: { opcoes: string[] }) {
  return (
    <ul className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1">
      {opcoes.map((o) => (
        <li key={o} className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-3.5 shrink-0 border border-gray-800" />
          {o}
        </li>
      ))}
    </ul>
  );
}

function TabelaMembros({ membros }: { membros: MembroForm[] | null }) {
  const linhas = membros ?? Array.from({ length: LINHAS_MEMBROS_EM_BRANCO }, () => null);
  if (membros && membros.length === 0) return <p className="text-gray-700">Nenhuma pessoa informada.</p>;
  return (
    <table className="w-[calc(100%-1px)] table-fixed border-collapse text-left">
      <thead>
        <tr>
          {COLUNAS_MEMBRO.map((c) => (
            <th key={c.campo} className={`border border-gray-500 px-1.5 py-0.5 text-[11px] font-semibold print:text-[8pt] ${LARGURA_COLUNA[c.campo] ?? ""}`}>
              {c.rotulo}
              {c.opcoes && !membros ? ` (${Object.values(c.opcoes).join("/")})` : ""}
            </th>
          ))}
          <th className="w-[14%] border border-gray-500 px-1.5 py-0.5 text-[11px] font-semibold print:text-[8pt]">
            Participa?{membros ? "" : " (Sim/Não)"}
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((m, i) => (
          <tr key={i} className="break-inside-avoid">
            {COLUNAS_MEMBRO.map((c) => (
              <td key={c.campo} className="h-7 border border-gray-500 px-1.5">
                {m ? textoDoValor(c, m[c.campo]) || "—" : ""}
              </td>
            ))}
            <td className="h-7 border border-gray-500 px-1.5">{m ? (m.participa ? "Sim" : "Não") : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function BlocoCrianca({
  numero,
  membro,
  sensiveisAceito,
  incluirSigilosos,
}: {
  numero: number;
  membro: MembroForm | null;
  sensiveisAceito: boolean;
  incluirSigilosos: boolean;
}) {
  const itens = CAMPOS_CRIANCA.filter((c) => (incluirSigilosos || !c.sigiloso) && (sensiveisAceito || !c.sensivel));
  const sigilosoOmitido = !incluirSigilosos && CAMPOS_CRIANCA.some((c) => c.sigiloso);
  return (
    <div className="mb-2 break-inside-avoid rounded border border-gray-500 p-2">
      <p className="mb-1 font-semibold">
        Criança {numero}
        {membro ? `: ${membro.nome}` : ""}
        {membro?.dataNascimento ? ` · nascimento: ${dataBr(membro.dataNascimento)}` : ""}
      </p>
      {membro ? (
        <dl className="grid grid-cols-3 gap-x-5 gap-y-1.5">
          {itens
            .filter((c) => !c.condicional || textoDoValor(c, membro[c.campo]) !== "")
            .map((c) => (
              <Valor key={c.campo} rotulo={c.sigiloso ? `${c.rotulo} (sigiloso)` : c.rotulo} span={spanPreenchido(c)}>
                {textoDoValor(c, membro[c.campo])}
              </Valor>
            ))}
          {!sensiveisAceito && (
            <Valor rotulo="Condição de saúde ou alergia" span={3}>
              Não registrada (sem consentimento para dados sensíveis).
            </Valor>
          )}
          {sigilosoOmitido && (
            <Valor rotulo={CAMPO.motivoProcura} span={3}>
              Não impresso (informação sigilosa).
            </Valor>
          )}
        </dl>
      ) : (
        <div className="grid grid-cols-2 gap-x-6 gap-y-2">
          <div className="col-span-2">
            <Linha rotulo={CAMPO.membroNome} />
          </div>
          {itens.map((c) => (
            <CampoEmBranco key={c.campo} item={c.sigiloso ? { ...c, rotulo: `${c.rotulo} (sigiloso: só a equipe vê)` } : c} />
          ))}
        </div>
      )}
    </div>
  );
}

function Termo({
  titulo,
  registro,
  emBranco,
  children,
}: {
  titulo: string;
  registro?: Consentimento;
  emBranco: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3 break-inside-avoid">
      <p className="font-semibold">{titulo}</p>
      <div className="flex flex-col gap-1 text-justify">{children}</div>
      {!emBranco && (
        <p className="mt-1 border border-gray-500 px-2 py-1">
          {registro ? (
            <>
              <strong>
                {registro.revogadoEm ? "Revogado" : registro.aceito ? "Aceito" : "Não aceito"}
              </strong>{" "}
              · versão {registro.versaoTermo} · {formatarDataHora(registro.aceitoEm)} · por {registro.nomeResponsavel}
              {registro.revogadoEm ? ` · revogado em ${formatarData(registro.revogadoEm)}` : ""}
            </>
          ) : (
            "Sem registro no sistema."
          )}
        </p>
      )}
    </div>
  );
}

function Assinatura({ rotulo, nome }: { rotulo: string; nome?: string }) {
  return (
    <div className="text-center">
      <div className="h-10 border-b border-gray-900" />
      <p className="mt-1 font-semibold">{rotulo}</p>
      {nome && <p className="text-gray-700">{nome}</p>}
    </div>
  );
}
