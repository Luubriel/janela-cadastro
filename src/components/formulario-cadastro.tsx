"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { AvisoNisPendente } from "@/components/aviso-nis";
import { CampoData } from "@/components/campo-data";
import { CampoMoeda } from "@/components/campo-moeda";
import type { PeriodoEscolar, Turno } from "@/generated/prisma/enums";
import { foraDaFaixaScfv, MOTIVOS_PROCURA_SCFV, rotulosMotivoProcura, TEXTO_FAIXA_SCFV } from "@/lib/programa-scfv";
import {
  calcularIdade,
  DADOS_INICIAIS,
  type DadosCadastro,
  MAX_MEMBROS,
  MEMBRO_VAZIO,
  type MembroForm,
  nisPendentes,
  TITULO_ETAPA,
  TOTAL_ETAPAS,
  type TriEstado,
  validarEtapa,
} from "@/lib/cadastro";
import type { EstadoCadastro } from "@/lib/cadastro-servidor";
import { CAMPO, obrigatorio, opcional } from "@/lib/campos-ficha";
import { CONDICIONALIDADES, DADOS_SENSIVEIS, ROTULO_NOME_ACEITE, USO_IMAGEM } from "@/lib/termos";
import { mascaraCep, mascaraCpf, mascaraNis, mascaraTelefone, reaisParaMoeda, soDigitos } from "@/lib/mascaras";
import {
  DOCUMENTOS,
  ROTULO_BENEFICIO,
  ROTULO_ESCOLARIDADE,
  ROTULO_PERIODO_ESCOLAR,
  ROTULO_ESTADO_CIVIL,
  ROTULO_ETNIA,
  ROTULO_GRUPO,
  ROTULO_IDENTIDADE_GENERO,
  ROTULO_INSTALACAO,
  ROTULO_MORADIA,
  ROTULO_REDE_APOIO,
  ROTULO_SIM_NAO,
  ROTULO_TRANSPORTE,
  ROTULO_TURNO,
} from "@/lib/rotulos";

type Acao = (estado: EstadoCadastro, formData: FormData) => Promise<EstadoCadastro>;

type Props = {
  acao: Acao;
  /**
   * "convite": página pública. "painel": modo entrevista. "edicao": ajuste de uma ficha já salva (sem
   * termos: os consentimentos não são recriados). A ficha é sempre do responsável; o formulário não
   * inscreve em programa (o colaborador inscreve na ficha, #44).
   */
  modo: "convite" | "painel" | "edicao";
  /** Modo edição: valores atuais da ficha e id da pessoa. No modo entrevista: dados vindos da triagem. */
  dadosIniciais?: DadosCadastro;
  pessoaId?: string;
  /** Modo edição: etapa em que o formulário abre (links "Editar ..." da ficha). */
  etapaInicial?: number;
  /** Opções ativas das listas configuráveis (só nomes), usadas como sugestões. O texto livre continua valendo. */
  sugestoes?: { cras: string[]; ubs: string[] };
  /** Token do convite, enviado junto com o formulário. */
  token?: string;
  /** Modo entrevista a partir de uma triagem aprovada (#46): id enviado junto com o formulário. */
  triagemId?: string;
};

const SIM_NAO: [string, string][] = [
  ["SIM", "Sim"],
  ["NAO", "Não"],
];

export function FormularioCadastro({ acao, modo, token, triagemId, dadosIniciais, pessoaId, etapaInicial = 1, sugestoes }: Props) {
  const edicao = modo === "edicao";
  // Os dados ficam só na memória desta página até o envio (sem rascunho no navegador: são dados sensíveis).
  const [dados, setDados] = useState<DadosCadastro>(dadosIniciais ?? DADOS_INICIAIS);
  const [etapa, setEtapa] = useState(etapaInicial);
  const [erro, setErro] = useState<string | null>(null);
  const alertaErro = useRef<HTMLParagraphElement>(null);
  const [cepEstado, setCepEstado] = useState<"" | "buscando" | "erro" | "inexistente">("");
  const cepAtual = useRef("");
  const campoCep = useRef<HTMLInputElement>(null);
  const [focarCep, setFocarCep] = useState(false);
  const topo = useRef<HTMLDivElement>(null);

  const [estado, enviar, enviando] = useActionState(
    async (anterior: EstadoCadastro, formData: FormData) => {
      const r = await acao(anterior, formData);
      if (r?.erro) {
        mostrarErro(r.erro);
        if (r.etapa) setEtapa(r.etapa);
      }
      return r;
    },
    undefined,
  );

  const idadeResponsavel = calcularIdade(dados.dataNascimento);

  function set<K extends keyof DadosCadastro>(campo: K, valor: DadosCadastro[K]) {
    setDados((d) => ({ ...d, [campo]: valor }));
  }

  function mostrarErro(mensagem: string) {
    // Erro de CEP (inclusive na edição de ficha antiga sem CEP): leva direto ao campo.
    setFocarCep(/CEP/.test(mensagem));
    setErro(mensagem);
  }

  // Com os botões fixos no rodapé do celular, o aviso de erro pode ficar fora da tela: traz para o centro.
  useEffect(() => {
    if (!erro) return;
    if (focarCep && etapa === 1 && campoCep.current) {
      campoCep.current.focus();
      campoCep.current.scrollIntoView({ block: "center" });
    } else {
      alertaErro.current?.scrollIntoView({ block: "center" });
    }
  }, [erro, focarCep, etapa]);

  function irParaTopo() {
    topo.current?.scrollIntoView({ block: "start" });
  }

  function mudarEtapa(nova: number) {
    setErro(null);
    // Quem aceita os termos é o próprio responsável: sugere o nome dele (editável).
    if (!edicao && nova === TOTAL_ETAPAS && !dados.nomeResponsavel) {
      set("nomeResponsavel", dados.nomeCompleto);
    }
    setEtapa(nova);
    requestAnimationFrame(irParaTopo);
  }

  function avancar() {
    // Na edição a navegação é livre: a ficha inteira é conferida ao salvar.
    const problema = edicao ? null : validarEtapa(etapa, dados);
    if (problema) {
      mostrarErro(problema);
      return;
    }
    mudarEtapa(etapa + 1);
  }

  function submeter(e: React.FormEvent) {
    e.preventDefault();
    // No primeiro preenchimento, só a última etapa envia. Na edição, "enviar" (Enter) só avança.
    if (etapa < TOTAL_ETAPAS) return avancar();
    if (!edicao) salvar();
  }

  /** Confere a ficha inteira e grava; um erro em outra etapa leva até ela. */
  function salvar() {
    for (let i = 1; i <= TOTAL_ETAPAS; i++) {
      if (edicao && i === TOTAL_ETAPAS) continue; // os termos não são alterados na edição
      const problema = validarEtapa(i, dados);
      if (problema) {
        mostrarErro(problema);
        setEtapa(i);
        return;
      }
    }
    setErro(null);
    const fd = new FormData();
    fd.set("dados", JSON.stringify(dados));
    if (token) fd.set("token", token);
    if (pessoaId) fd.set("pessoaId", pessoaId);
    if (triagemId) fd.set("triagemId", triagemId);
    startTransition(() => enviar(fd));
  }

  async function buscarCep(valor: string) {
    const mascarado = mascaraCep(valor);
    set("cep", mascarado);
    const digitos = soDigitos(mascarado);
    cepAtual.current = digitos;
    if (digitos.length !== 8) {
      setCepEstado("");
      return;
    }
    setCepEstado("buscando");
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${digitos}/json/`);
      if (!resp.ok) throw new Error("falha");
      const j = (await resp.json()) as {
        erro?: boolean | string;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (cepAtual.current !== digitos) return; // o CEP mudou enquanto buscava
      if (j.erro) {
        setCepEstado("inexistente");
        return;
      }
      setDados((d) => ({
        ...d,
        logradouro: j.logradouro ?? "",
        bairro: j.bairro ?? "",
        cidade: j.localidade ?? "",
        uf: j.uf ?? "",
      }));
      setCepEstado("");
    } catch {
      if (cepAtual.current === digitos) setCepEstado("erro");
    }
  }

  function alternar(campo: "redeApoio" | "beneficios" | "instalacoes" | "meioTransporte" | "gruposParticipa", codigo: string) {
    setDados((d) => ({
      ...d,
      [campo]: d[campo].includes(codigo) ? d[campo].filter((c) => c !== codigo) : [...d[campo], codigo],
    }));
  }

  function setMembro(i: number, parcial: Partial<MembroForm>) {
    setDados((d) => ({ ...d, membros: d.membros.map((m, j) => (j === i ? { ...m, ...parcial } : m)) }));
  }

  function alternarMotivo(i: number, codigo: string) {
    setDados((d) => ({
      ...d,
      membros: d.membros.map((m, j) =>
        j !== i
          ? m
          : {
              ...m,
              motivoProcura: m.motivoProcura.includes(codigo)
                ? m.motivoProcura.filter((c) => c !== codigo)
                : [...m.motivoProcura, codigo],
            },
      ),
    }));
  }

  if (estado?.sucesso) {
    return (
      <div role="status" className="py-4 text-center">
        <p className="text-3xl">✓</p>
        <h1 className="mt-2 text-2xl font-semibold">
          {modo === "convite" ? "Recebemos seu cadastro!" : "Cadastro salvo!"}
        </h1>
        {modo === "convite" ? (
          <p className="mt-3 text-gray-700">
            A equipe da Janela para o Futuro vai entrar em contato pelo WhatsApp. Obrigado, {estado.sucesso.nome.split(" ")[0]}!
          </p>
        ) : (
          <>
            <p className="mt-3 text-gray-700">
              O cadastro de <strong>{estado.sucesso.nome}</strong> foi salvo. Abra a ficha para inscrever a
              família nos programas (no SCFV, cada criança participante é inscrita pela lista de crianças).
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {estado.sucesso.id && (
                <Link href={`/painel/cadastros/${estado.sucesso.id}`} className="botao-primario">
                  Abrir ficha
                </Link>
              )}
              <Link href="/painel/triagem" className="botao-secundario">
                Voltar para a triagem
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submeter} noValidate className="flex flex-col gap-6">
      <div ref={topo} className="scroll-mt-4">
        <Progresso etapa={etapa} irParaEtapa={edicao ? mudarEtapa : undefined} />
        <h2 className="mt-4 text-xl font-semibold">
          {edicao && etapa === TOTAL_ETAPAS ? "Revisão" : TITULO_ETAPA[etapa - 1]}
        </h2>
      </div>

      {modo === "convite" && etapa === 1 && (
        <p className="rounded-xl bg-marca-50 px-4 py-3 text-marca-800">
          Olá! O cadastro leva uns 10 minutos. Você pode voltar e corrigir qualquer resposta antes de enviar.
        </p>
      )}

      {etapa === 1 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <p className="text-sm text-gray-600 sm:col-span-2">
            Estes são os dados do(a) <strong>responsável</strong> pela família. As crianças entram na próxima etapa,
            na composição familiar.
          </p>
          <Campo rotulo={obrigatorio(CAMPO.nomeCompleto)} className="sm:col-span-2">
            <input
              value={dados.nomeCompleto}
              onChange={(e) => set("nomeCompleto", e.target.value)}
              autoComplete="name"
              className="campo"
            />
          </Campo>
          <Campo rotulo={opcional(CAMPO.nomeSocial)} className="sm:col-span-2">
            <input value={dados.nomeSocial} onChange={(e) => set("nomeSocial", e.target.value)} className="campo" />
          </Campo>

          <Campo rotulo={obrigatorio(CAMPO.dataNascimento)}>
            <CampoData nascimento value={dados.dataNascimento} onChange={(v) => set("dataNascimento", v)} />
            {idadeResponsavel !== null && idadeResponsavel < 18 && (
              <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Atenção: esta ficha é do(a) <strong>responsável</strong> ({idadeResponsavel} anos). Os dados da criança
                vão na próxima etapa. Você pode continuar; a equipe vai conferir.
              </p>
            )}
          </Campo>
          <Campo rotulo={obrigatorio(CAMPO.cpf)}>
            <input
              inputMode="numeric"
              placeholder="000.000.000-00"
              value={dados.cpf}
              onChange={(e) => set("cpf", mascaraCpf(e.target.value))}
              className="campo"
            />
          </Campo>
          <Campo rotulo={CAMPO.nis}>
            <input
              inputMode="numeric"
              placeholder="000.00000.00-0"
              value={dados.nis}
              onChange={(e) => set("nis", mascaraNis(e.target.value))}
              className="campo"
            />
            <Dica>
              Número do CadÚnico (o mesmo do Bolsa Família) do(a) responsável. Se não tiver agora, pode trazer depois.
            </Dica>
          </Campo>
          <Campo rotulo={opcional(CAMPO.rg)}>
            <input value={dados.rg} onChange={(e) => set("rg", e.target.value)} className="campo" />
          </Campo>

          <Campo rotulo={obrigatorio(CAMPO.telefonePrincipal)}>
            <input
              type="tel"
              inputMode="numeric"
              placeholder="(11) 91234-5678"
              autoComplete="tel"
              value={dados.telefonePrincipal}
              onChange={(e) => set("telefonePrincipal", mascaraTelefone(e.target.value))}
              className="campo"
            />
          </Campo>
          <Grupo rotulo={CAMPO.principalWhatsapp}>
            <Opcoes
              nome="principalWhatsapp"
              valor={dados.principalWhatsapp}
              opcoes={SIM_NAO}
              onChange={(v) => set("principalWhatsapp", v as TriEstado)}
            />
          </Grupo>
          <Campo rotulo={opcional(CAMPO.telefoneSecundario)}>
            <input
              type="tel"
              inputMode="numeric"
              value={dados.telefoneSecundario}
              onChange={(e) => set("telefoneSecundario", mascaraTelefone(e.target.value))}
              className="campo"
            />
          </Campo>
          <Campo rotulo={opcional(CAMPO.email)}>
            <input
              type="email"
              autoComplete="email"
              value={dados.email}
              onChange={(e) => set("email", e.target.value)}
              className="campo"
            />
          </Campo>

          <Campo rotulo={obrigatorio(CAMPO.cep)}>
            <input
              ref={campoCep}
              inputMode="numeric"
              placeholder="00000-000"
              autoComplete="postal-code"
              value={dados.cep}
              onChange={(e) => buscarCep(e.target.value)}
              className="campo"
            />
            <Dica>Obrigatório. Ao digitar o CEP, o endereço é preenchido sozinho.</Dica>
            {cepEstado === "buscando" && <Dica>Buscando endereço...</Dica>}
            {cepEstado === "inexistente" && <Dica>CEP não encontrado. Preencha o endereço abaixo.</Dica>}
            {cepEstado === "erro" && (
              <Dica>Não foi possível buscar o CEP agora. Preencha o endereço abaixo.</Dica>
            )}
          </Campo>
          <Campo rotulo={CAMPO.logradouro}>
            <input value={dados.logradouro} onChange={(e) => set("logradouro", e.target.value)} className="campo" />
          </Campo>
          <Campo rotulo={CAMPO.numero}>
            <input value={dados.numero} onChange={(e) => set("numero", e.target.value)} className="campo" />
          </Campo>
          <Campo rotulo={CAMPO.complemento}>
            <input value={dados.complemento} onChange={(e) => set("complemento", e.target.value)} className="campo" />
          </Campo>
          <Campo rotulo={CAMPO.bairro}>
            <input value={dados.bairro} onChange={(e) => set("bairro", e.target.value)} className="campo" />
          </Campo>
          <div className="grid grid-cols-[1fr_5rem] gap-3">
            <Campo rotulo={CAMPO.cidade}>
              <input value={dados.cidade} onChange={(e) => set("cidade", e.target.value)} className="campo" />
            </Campo>
            <Campo rotulo={CAMPO.uf}>
              <input
                maxLength={2}
                value={dados.uf}
                onChange={(e) => set("uf", e.target.value.toUpperCase())}
                className="campo"
              />
            </Campo>
          </div>
          <Campo rotulo={opcional(CAMPO.cidadeNascimento)}>
            <input
              value={dados.cidadeNascimento}
              onChange={(e) => set("cidadeNascimento", e.target.value)}
              className="campo"
            />
          </Campo>

          <Campo rotulo={CAMPO.escolaridade}>
            <Seletor valor={dados.escolaridade} rotulos={ROTULO_ESCOLARIDADE} onChange={(v) => set("escolaridade", v)} />
          </Campo>
          <Campo rotulo={CAMPO.estadoCivil}>
            <Seletor valor={dados.estadoCivil} rotulos={ROTULO_ESTADO_CIVIL} onChange={(v) => set("estadoCivil", v)} />
          </Campo>
          <Campo rotulo={CAMPO.identidadeGenero}>
            <Seletor
              valor={dados.identidadeGenero}
              rotulos={ROTULO_IDENTIDADE_GENERO}
              onChange={(v) => set("identidadeGenero", v)}
            />
          </Campo>
          <Campo rotulo={CAMPO.etnia}>
            <Seletor valor={dados.etnia} rotulos={ROTULO_ETNIA} onChange={(v) => set("etnia", v)} />
          </Campo>

          <Grupo rotulo={CAMPO.trabalha}>
            <Opcoes
              nome="trabalha"
              valor={dados.trabalha}
              opcoes={SIM_NAO}
              onChange={(v) => set("trabalha", v as TriEstado)}
            />
          </Grupo>
          {dados.trabalha === "SIM" && (
            <Campo rotulo={CAMPO.ocupacao}>
              <input value={dados.ocupacao} onChange={(e) => set("ocupacao", e.target.value)} className="campo" />
            </Campo>
          )}
        </div>
      )}

      {etapa === 2 && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">{CAMPO.membros}</p>
            <p className="text-sm text-gray-600">
              Inclua as crianças. Para cada criança que vai participar das atividades da ONG, marque a opção e
              preencha os dados dela.
            </p>
            {dados.membros.length === 0 && (
              <p className="text-sm text-gray-600">Ninguém adicionado. Se mora sozinho(a), siga para o próximo passo.</p>
            )}
            {dados.membros.map((m, i) => (
              <fieldset key={i} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-2">
                <legend className="px-1 text-sm font-medium">Pessoa {i + 1}</legend>
                <Campo rotulo={obrigatorio(CAMPO.membroNome)}>
                  <input value={m.nome} onChange={(e) => setMembro(i, { nome: e.target.value })} className="campo" />
                </Campo>
                <Campo rotulo={obrigatorio(CAMPO.parentesco)}>
                  <input
                    value={m.parentesco}
                    onChange={(e) => setMembro(i, { parentesco: e.target.value })}
                    placeholder="ex.: filho(a), mãe, esposo(a)"
                    className="campo"
                  />
                </Campo>
                <Campo rotulo={obrigatorio(CAMPO.dataNascimento)}>
                  <CampoData nascimento value={m.dataNascimento} onChange={(v) => setMembro(i, { dataNascimento: v })} />
                </Campo>
                <Grupo rotulo={CAMPO.trabalha}>
                  <Opcoes
                    nome={`membro-trabalha-${i}`}
                    valor={m.trabalha}
                    opcoes={SIM_NAO}
                    onChange={(v) => setMembro(i, { trabalha: v as TriEstado })}
                  />
                </Grupo>
                <label className={`${PILULA} sm:col-span-2`}>
                  <input
                    type="checkbox"
                    checked={m.participa}
                    onChange={(e) => setMembro(i, { participa: e.target.checked })}
                    className="size-5 accent-marca-600"
                  />
                  {CAMPO.participa}
                </label>
                {m.participa && (
                  <CamposCrianca
                    membro={m}
                    i={i}
                    setMembro={setMembro}
                    alternarMotivo={alternarMotivo}
                    semConsentimento={edicao && dados.consentimentoDadosSensiveis === "NAO"}
                  />
                )}
                <div className="flex items-end sm:col-span-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setDados((d) => ({ ...d, membros: d.membros.filter((_, j) => j !== i) }))}
                    className="rounded-md px-3 py-2 text-sm text-red-700 underline"
                  >
                    Remover pessoa
                  </button>
                </div>
              </fieldset>
            ))}
            {dados.membros.length < MAX_MEMBROS && (
              <button
                type="button"
                onClick={() => setDados((d) => ({ ...d, membros: [...d.membros, { ...MEMBRO_VAZIO }] }))}
                className="rounded-md border border-dashed border-marca-500 px-4 py-3 font-medium text-marca-700"
              >
                + adicionar pessoa
              </button>
            )}
          </div>

          <Grupo rotulo={`${CAMPO.redeApoio} (marque todas que se aplicam)`}>
            <Marcadores
              valores={dados.redeApoio}
              rotulos={ROTULO_REDE_APOIO}
              onToggle={(c) => alternar("redeApoio", c)}
            />
          </Grupo>
          {dados.redeApoio.includes("OUTROS") && (
            <Campo rotulo={CAMPO.redeApoioOutros}>
              <input value={dados.redeApoioOutros} onChange={(e) => set("redeApoioOutros", e.target.value)} className="campo" />
            </Campo>
          )}

          <Grupo rotulo={`${CAMPO.gruposParticipa} (marque todos que se aplicam)`}>
            <Marcadores
              valores={dados.gruposParticipa}
              rotulos={ROTULO_GRUPO}
              onToggle={(c) => alternar("gruposParticipa", c)}
            />
          </Grupo>
          {dados.gruposParticipa.includes("OUTROS") && (
            <Campo rotulo={CAMPO.gruposOutros}>
              <input value={dados.gruposOutros} onChange={(e) => set("gruposOutros", e.target.value)} className="campo" />
            </Campo>
          )}
        </div>
      )}

      {etapa === 3 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <Campo rotulo={obrigatorio(CAMPO.crasReferencia)} className="sm:col-span-2">
            <input
              list="sugestoes-cras"
              value={dados.crasReferencia}
              onChange={(e) => set("crasReferencia", e.target.value)}
              className="campo"
            />
            <Sugestoes id="sugestoes-cras" nomes={sugestoes?.cras} />
            <Dica>Escolha da lista ou digite o nome do CRAS.</Dica>
          </Campo>

          <Grupo rotulo={CAMPO.recebeBeneficio} className="sm:col-span-2">
            <Opcoes
              nome="recebeBeneficio"
              valor={dados.recebeBeneficio}
              opcoes={SIM_NAO}
              onChange={(v) => set("recebeBeneficio", v as TriEstado)}
            />
          </Grupo>
          {dados.recebeBeneficio === "SIM" && (
            <>
              <Grupo rotulo={CAMPO.beneficios} className="sm:col-span-2">
                <Marcadores
                  valores={dados.beneficios}
                  rotulos={ROTULO_BENEFICIO}
                  onToggle={(c) => alternar("beneficios", c)}
                />
              </Grupo>
              {dados.beneficios.includes("OUTROS") && (
                <Campo rotulo={CAMPO.beneficiosOutros} className="sm:col-span-2">
                  <input
                    value={dados.beneficiosOutros}
                    onChange={(e) => set("beneficiosOutros", e.target.value)}
                    className="campo"
                  />
                </Campo>
              )}
            </>
          )}

          <Campo rotulo={CAMPO.rendaFamiliarTotal}>
            <CampoMoeda value={dados.rendaFamiliarTotal} onChange={(v) => set("rendaFamiliarTotal", v)} />
            <Dica>Some a renda de todas as pessoas da casa.</Dica>
          </Campo>
          <Campo rotulo={CAMPO.despesasMensais}>
            <CampoMoeda value={dados.despesasMensais} onChange={(v) => set("despesasMensais", v)} />
            <Dica>Inclua aluguel, contas, alimentação e transporte.</Dica>
          </Campo>

          <Grupo rotulo={CAMPO.moradia} className="sm:col-span-2">
            <Opcoes
              nome="moradia"
              valor={dados.moradia}
              opcoes={Object.entries(ROTULO_MORADIA)}
              onChange={(v) => set("moradia", v)}
            />
          </Grupo>
          {dados.moradia === "OUTRO" && (
            <Campo rotulo={CAMPO.moradiaOutro} className="sm:col-span-2">
              <input value={dados.moradiaOutro} onChange={(e) => set("moradiaOutro", e.target.value)} className="campo" />
            </Campo>
          )}

          <Grupo rotulo={`${CAMPO.instalacoes} (marque o que tiver)`} className="sm:col-span-2">
            <Marcadores
              valores={dados.instalacoes}
              rotulos={ROTULO_INSTALACAO}
              onToggle={(c) => alternar("instalacoes", c)}
            />
          </Grupo>

          <Grupo rotulo={CAMPO.meioTransporte} className="sm:col-span-2">
            <Marcadores
              valores={dados.meioTransporte}
              rotulos={ROTULO_TRANSPORTE}
              onToggle={(c) => alternar("meioTransporte", c)}
            />
          </Grupo>
        </div>
      )}

      {etapa === 4 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-gray-600">Você tem os documentos abaixo?</p>
          {Object.entries(DOCUMENTOS).map(([campo, rotulo]) => (
            <Grupo key={campo} rotulo={rotulo}>
              <Opcoes
                nome={campo}
                valor={dados[campo as keyof DadosCadastro] as string}
                opcoes={Object.entries(ROTULO_SIM_NAO)}
                onChange={(v) => set(campo as keyof DadosCadastro, v as never)}
              />
            </Grupo>
          ))}
        </div>
      )}

      {etapa === 5 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <Grupo rotulo={CAMPO.problemaSaude}>
            <Opcoes
              nome="problemaSaude"
              valor={dados.problemaSaude}
              opcoes={SIM_NAO}
              onChange={(v) => set("problemaSaude", v as TriEstado)}
            />
          </Grupo>
          {dados.problemaSaude === "SIM" && (
            <Campo rotulo={CAMPO.problemaSaudeQual}>
              <input value={dados.problemaSaudeQual} onChange={(e) => set("problemaSaudeQual", e.target.value)} className="campo" />
            </Campo>
          )}

          <Grupo rotulo={CAMPO.deficiencia}>
            <Opcoes
              nome="deficiencia"
              valor={dados.deficiencia}
              opcoes={SIM_NAO}
              onChange={(v) => set("deficiencia", v as TriEstado)}
            />
          </Grupo>
          {dados.deficiencia === "SIM" && (
            <Campo rotulo={CAMPO.deficienciaQual}>
              <input value={dados.deficienciaQual} onChange={(e) => set("deficienciaQual", e.target.value)} className="campo" />
            </Campo>
          )}

          <Campo rotulo={obrigatorio(CAMPO.ubsReferencia)} className="sm:col-span-2">
            <input
              list="sugestoes-ubs"
              value={dados.ubsReferencia}
              onChange={(e) => set("ubsReferencia", e.target.value)}
              className="campo"
            />
            <Sugestoes id="sugestoes-ubs" nomes={sugestoes?.ubs} />
            <Dica>Escolha da lista ou digite o nome da UBS.</Dica>
          </Campo>

          <Campo rotulo={CAMPO.lazer} className="sm:col-span-2">
            <input value={dados.lazer} onChange={(e) => set("lazer", e.target.value)} className="campo" />
          </Campo>
        </div>
      )}

      {etapa === 6 && (
        <>
          <Resumo dados={dados} irParaEtapa={mudarEtapa} />
          {edicao ? (
            <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700">
              Os termos e consentimentos assinados não mudam por aqui. Para revogar a autorização de imagem, use a
              ficha.
            </p>
          ) : (
            <Termos dados={dados} set={set} />
          )}
        </>
      )}

      {erro && (
        <p
          ref={alertaErro}
          role="alert"
          className="scroll-mb-32 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {erro}
        </p>
      )}

      <p className="text-center text-sm text-gray-600">
        <a href="/privacidade" target="_blank" rel="noopener" className="underline">
          Política de privacidade
        </a>{" "}
        (abre em outra aba)
      </p>

      {/* No celular os botões ficam fixos no rodapé (com o espaço do cartão por baixo, para não cobrir o último campo). */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-gray-200 bg-white px-4 py-3 sm:static sm:mx-0 sm:gap-3 sm:border-0 sm:bg-transparent sm:p-0">
        {etapa > 1 && (
          <button
            type="button"
            onClick={() => mudarEtapa(etapa - 1)}
            disabled={enviando}
            className="botao-secundario px-3 py-3 sm:px-4"
          >
            Voltar
          </button>
        )}
        {edicao ? (
          <>
            {etapa < TOTAL_ETAPAS && (
              <button type="submit" disabled={enviando} className="botao-secundario px-3 py-3 sm:px-4">
                Próximo
              </button>
            )}
            {/* Na edição dá para salvar de qualquer etapa. */}
            <button type="button" onClick={salvar} disabled={enviando} className="botao-primario min-w-0 flex-1 px-3 py-3">
              {enviando ? "Salvando..." : "Salvar alterações"}
            </button>
          </>
        ) : (
          <button type="submit" disabled={enviando} className="botao-primario flex-1 py-3">
            {etapa < TOTAL_ETAPAS ? "Próximo" : enviando ? "Enviando..." : "Enviar cadastro"}
          </button>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------
// Progresso por etapas (bolinhas numeradas)
// ---------------------------------------------------------------------
const ROTULO_PROGRESSO = ["Você", "Família", "Casa e renda", "Documentos", "Saúde", "Revisão"];

// ---------------------------------------------------------------------
// Dados da criança participante (etapa 2)
// ---------------------------------------------------------------------

function CamposCrianca({
  membro: m,
  i,
  setMembro,
  alternarMotivo,
  semConsentimento,
}: {
  membro: MembroForm;
  /** Edição de ficha sem consentimento de dados sensíveis: a saúde da criança não é salva. */
  semConsentimento: boolean;
  i: number;
  setMembro: (i: number, parcial: Partial<MembroForm>) => void;
  alternarMotivo: (i: number, codigo: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg bg-marca-50 p-3 sm:col-span-2 sm:grid-cols-2">
      <p className="text-sm font-semibold text-marca-800 sm:col-span-2">
        Dados da criança (os com * são obrigatórios; o NIS pode ser trazido depois)
      </p>
      {foraDaFaixaScfv(m.dataNascimento) && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:col-span-2">
          Atenção: o SCFV atende crianças de {TEXTO_FAIXA_SCFV}. Você pode continuar; a equipe vai conferir.
        </p>
      )}
      <Campo rotulo={obrigatorio(CAMPO.escola)} className="sm:col-span-2">
        <input value={m.escola} onChange={(e) => setMembro(i, { escola: e.target.value })} className="campo" />
      </Campo>
      <Campo rotulo={obrigatorio(CAMPO.serie)}>
        <input
          value={m.serie}
          onChange={(e) => setMembro(i, { serie: e.target.value })}
          placeholder="ex.: 3º ano"
          className="campo"
        />
      </Campo>
      <Campo rotulo={obrigatorio(CAMPO.periodoEscolar)}>
        <Seletor
          valor={m.periodoEscolar}
          rotulos={ROTULO_PERIODO_ESCOLAR}
          onChange={(v) => setMembro(i, { periodoEscolar: v })}
        />
      </Campo>
      <Grupo rotulo={obrigatorio(CAMPO.turnoDesejado)}>
        <Opcoes
          nome={`membro-turno-${i}`}
          valor={m.turnoDesejado}
          opcoes={Object.entries(ROTULO_TURNO)}
          onChange={(v) => setMembro(i, { turnoDesejado: v })}
        />
      </Grupo>
      <Campo rotulo={CAMPO.nisCrianca}>
        <input
          inputMode="numeric"
          placeholder="000.00000.00-0"
          value={m.nis}
          onChange={(e) => setMembro(i, { nis: mascaraNis(e.target.value) })}
          className="campo"
        />
        <Dica>Se não tiver agora, pode trazer depois.</Dica>
      </Campo>
      <Grupo rotulo={CAMPO.condicaoSaude} className="sm:col-span-2">
        <p className="text-sm text-gray-600">
          {semConsentimento
            ? "A família não aceitou o registro de dados sensíveis: esta resposta não será salva."
            : "Dado de saúde: só é guardado com o consentimento de dados sensíveis (no fim da ficha)."}
        </p>
        <Opcoes
          nome={`membro-condicao-${i}`}
          valor={m.condicaoSaude}
          opcoes={SIM_NAO}
          onChange={(v) => setMembro(i, { condicaoSaude: v as TriEstado })}
        />
      </Grupo>
      {m.condicaoSaude === "SIM" && (
        <Campo rotulo={obrigatorio(CAMPO.condicaoSaudeQual)} className="sm:col-span-2">
          <input
            value={m.condicaoSaudeQual}
            onChange={(e) => setMembro(i, { condicaoSaudeQual: e.target.value })}
            placeholder="ex.: alergia a amendoim, asma"
            className="campo"
          />
        </Campo>
      )}
      <Grupo rotulo={`${CAMPO.motivoProcura} * (marque todos que se aplicam)`} className="sm:col-span-2">
        <p className="text-sm text-gray-600">Informação sigilosa: só a equipe da ONG vê, e só na ficha.</p>
        <Marcadores valores={m.motivoProcura} rotulos={MOTIVOS_PROCURA_SCFV} onToggle={(c) => alternarMotivo(i, c)} />
      </Grupo>
      {m.motivoProcura.includes("OUTROS") && (
        <Campo rotulo={obrigatorio(CAMPO.motivoProcuraOutro)} className="sm:col-span-2">
          <input
            value={m.motivoProcuraOutro}
            onChange={(e) => setMembro(i, { motivoProcuraOutro: e.target.value })}
            className="campo"
          />
        </Campo>
      )}
    </div>
  );
}


/** Bolinhas das etapas. Com `irParaEtapa` (edição), cada uma é um botão. */
function Progresso({ etapa, irParaEtapa }: { etapa: number; irParaEtapa?: (n: number) => void }) {
  return (
    <nav aria-label={irParaEtapa ? "Etapas da ficha" : "Progresso do cadastro"}>
      <ol className="flex items-start">
        {ROTULO_PROGRESSO.map((rotulo, i) => {
          const n = i + 1;
          const atual = n === etapa;
          const concluida = !irParaEtapa && n < etapa;
          return (
            <li
              key={rotulo}
              aria-current={atual && !irParaEtapa ? "step" : undefined}
              className="relative flex flex-1 flex-col items-center gap-1 text-center"
            >
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute top-4 right-1/2 h-0.5 w-full ${n <= etapa ? "bg-marca-600" : "bg-gray-300"}`}
                />
              )}
              <span
                aria-hidden
                className={`relative z-10 flex size-8 items-center justify-center rounded-full text-sm font-bold ${
                  atual
                    ? "bg-marca-600 text-white ring-4 ring-marca-200"
                    : concluida
                      ? "bg-marca-700 text-white"
                      : "border-2 border-gray-400 bg-white text-gray-600"
                }`}
              >
                {concluida ? "✓" : n}
              </span>
              <span
                aria-hidden
                className={`text-[0.7rem] leading-tight ${atual ? "font-bold text-gray-900" : "text-gray-600"}`}
              >
                {rotulo}
              </span>
              {irParaEtapa ? (
                // Botão invisível por cima da bolinha e do nome: a área de toque é o item inteiro.
                <button
                  type="button"
                  onClick={() => irParaEtapa(n)}
                  aria-current={atual ? "step" : undefined}
                  className="absolute inset-0 z-20 cursor-pointer rounded-md hover:bg-marca-600/10"
                >
                  <span className="sr-only">
                    Etapa {n} de {TOTAL_ETAPAS}: {rotulo}
                  </span>
                </button>
              ) : (
                <span className="sr-only">
                  Etapa {n} de {TOTAL_ETAPAS}: {rotulo}
                  {concluida ? " (concluída)" : atual ? " (etapa atual)" : ""}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ---------------------------------------------------------------------
// Resumo (etapa 6)
// ---------------------------------------------------------------------

function Resumo({ dados, irParaEtapa }: { dados: DadosCadastro; irParaEtapa: (n: number) => void }) {
  const sn = (v: string) => (v === "SIM" ? "Sim" : v === "NAO" ? "Não" : "");
  const lista = (valores: string[], rotulos: Record<string, string>, outros?: string) =>
    valores.map((c) => (c === "OUTROS" && outros ? `${rotulos[c]}: ${outros}` : rotulos[c])).join(", ");
  const reais = (v: string) => (v ? `R$ ${reaisParaMoeda(v) ?? v}` : "");
  const sensiveis = dados.consentimentoDadosSensiveis === "SIM";
  const idade = calcularIdade(dados.dataNascimento);
  const endereco = [
    [dados.logradouro, dados.numero].filter(Boolean).join(", "),
    dados.complemento,
    dados.bairro,
    [dados.cidade, dados.uf].filter(Boolean).join("/"),
    dados.cep,
  ]
    .filter(Boolean)
    .join(" · ");
  const membros = dados.membros.filter((m) => m.nome.trim() || m.parentesco.trim());
  const data = (iso: string) => iso.split("-").reverse().join("/");

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-600">Confira os dados. Para corrigir algo, toque em &quot;Editar&quot;.</p>

      <AvisoNisPendente
        faltam={nisPendentes(
          dados,
          membros.filter((m) => m.participa),
        )}
      >
        Dá para continuar sem ele, mas o NIS precisa ser trazido à ONG (cartão do Bolsa Família ou do CadÚnico).
      </AvisoNisPendente>

      <Secao titulo="Identificação" etapa={1} editar={irParaEtapa}>
        <Linha rotulo="Responsável" valor={dados.nomeCompleto} />
        <Linha rotulo="Nome social" valor={dados.nomeSocial} />
        <Linha rotulo="Nascimento" valor={dados.dataNascimento ? `${dados.dataNascimento.split("-").reverse().join("/")}${idade !== null ? ` (${idade} anos)` : ""}` : ""} />
        <Linha rotulo="CPF" valor={dados.cpf} />
        <Linha rotulo="NIS da família" valor={dados.nis} />
        <Linha rotulo="RG" valor={dados.rg} />
        <Linha rotulo="Telefone" valor={`${dados.telefonePrincipal}${dados.principalWhatsapp === "SIM" ? " (WhatsApp)" : ""}`} />
        <Linha rotulo="Telefone 2" valor={dados.telefoneSecundario} />
        <Linha rotulo="E-mail" valor={dados.email} />
        <Linha rotulo="Endereço" valor={endereco} />
        <Linha rotulo="Cidade natal" valor={dados.cidadeNascimento} />
        <Linha rotulo="Escolaridade" valor={ROTULO_ESCOLARIDADE[dados.escolaridade] ?? ""} />
        <Linha rotulo="Estado civil" valor={ROTULO_ESTADO_CIVIL[dados.estadoCivil] ?? ""} />
        {sensiveis && <Linha rotulo="Gênero" valor={ROTULO_IDENTIDADE_GENERO[dados.identidadeGenero] ?? ""} />}
        {sensiveis && <Linha rotulo="Etnia" valor={ROTULO_ETNIA[dados.etnia] ?? ""} />}
        <Linha rotulo="Trabalha" valor={[sn(dados.trabalha), dados.trabalha === "SIM" ? dados.ocupacao : ""].filter(Boolean).join(" · ")} />
      </Secao>

      <Secao titulo="Composição familiar" etapa={2} editar={irParaEtapa}>
        {membros.map((m, i) => (
          <Linha
            key={i}
            rotulo={`Pessoa ${i + 1}`}
            valor={[m.nome, m.parentesco, m.dataNascimento ? data(m.dataNascimento) : "", m.participa ? "participa das atividades" : ""]
              .filter(Boolean)
              .join(" · ")}
          />
        ))}
        {membros
          .filter((m) => m.participa)
          .map((m, i) => (
            <Linha
              key={`c${i}`}
              rotulo={`Criança: ${m.nome.split(" ")[0]}`}
              valor={[
                m.escola,
                m.serie,
                `escola: ${ROTULO_PERIODO_ESCOLAR[m.periodoEscolar as PeriodoEscolar] ?? "—"}`,
                `ONG: ${ROTULO_TURNO[m.turnoDesejado as Turno] ?? "—"}`,
                m.nis ? `NIS ${m.nis}` : "",
                dados.consentimentoDadosSensiveis !== "NAO" && m.condicaoSaude
                  ? `saúde/alergia: ${m.condicaoSaude === "SIM" ? m.condicaoSaudeQual : "Não"}`
                  : "",
                `motivo: ${rotulosMotivoProcura(m.motivoProcura, m.motivoProcuraOutro).join(", ") || "—"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}
        <Linha rotulo="Rede de apoio" valor={lista(dados.redeApoio, ROTULO_REDE_APOIO, dados.redeApoioOutros)} />
        <Linha rotulo="Grupos" valor={lista(dados.gruposParticipa, ROTULO_GRUPO, dados.gruposOutros)} />
      </Secao>

      <Secao titulo="Situação socioeconômica" etapa={3} editar={irParaEtapa}>
        <Linha rotulo="CRAS" valor={dados.crasReferencia} />
        <Linha rotulo="Benefícios" valor={dados.recebeBeneficio === "SIM" ? lista(dados.beneficios, ROTULO_BENEFICIO, dados.beneficiosOutros) || "Sim" : sn(dados.recebeBeneficio)} />
        <Linha rotulo="Renda familiar" valor={reais(dados.rendaFamiliarTotal)} />
        <Linha rotulo="Moradia" valor={[ROTULO_MORADIA[dados.moradia], dados.moradia === "OUTRO" ? dados.moradiaOutro : ""].filter(Boolean).join(": ")} />
        <Linha rotulo="Instalações" valor={lista(dados.instalacoes, ROTULO_INSTALACAO)} />
        <Linha rotulo="Transporte" valor={lista(dados.meioTransporte, ROTULO_TRANSPORTE)} />
        <Linha rotulo="Despesas" valor={reais(dados.despesasMensais)} />
      </Secao>

      <Secao titulo="Documentos" etapa={4} editar={irParaEtapa}>
        {Object.entries(DOCUMENTOS).map(([campo, rotulo]) => (
          <Linha key={campo} rotulo={rotulo} valor={ROTULO_SIM_NAO[dados[campo as keyof DadosCadastro] as string] ?? ""} />
        ))}
      </Secao>

      <Secao titulo="Saúde e lazer" etapa={5} editar={irParaEtapa}>
        {sensiveis && (
          <Linha rotulo="Problema de saúde" valor={[sn(dados.problemaSaude), dados.problemaSaude === "SIM" ? dados.problemaSaudeQual : ""].filter(Boolean).join(": ")} />
        )}
        {sensiveis && (
          <Linha rotulo="Deficiência" valor={[sn(dados.deficiencia), dados.deficiencia === "SIM" ? dados.deficienciaQual : ""].filter(Boolean).join(": ")} />
        )}
        {!sensiveis && dados.consentimentoDadosSensiveis === "NAO" && (
          <p className="text-gray-500">Dados sensíveis (saúde, deficiência, etnia, gênero): não serão salvos.</p>
        )}
        <Linha rotulo="UBS" valor={dados.ubsReferencia} />
        <Linha rotulo="Lazer" valor={dados.lazer} />
      </Secao>
    </div>
  );
}

function Termos({
  dados,
  set,
}: {
  dados: DadosCadastro;
  set: <K extends keyof DadosCadastro>(campo: K, valor: DadosCadastro[K]) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">Termos e consentimentos</h3>

      <section className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
        <h4 className="font-semibold">Condicionalidades de atendimento</h4>
        <div className="text-sm text-gray-700">
          <p>{CONDICIONALIDADES.introducao}</p>
          <ol className="my-2 list-decimal pl-6">
            {CONDICIONALIDADES.itens.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <p>{CONDICIONALIDADES.conclusao}</p>
        </div>
        <label className={PILULA}>
          <input
            type="checkbox"
            checked={dados.aceiteCondicionalidades}
            onChange={(e) => set("aceiteCondicionalidades", e.target.checked)}
            className="size-5 accent-marca-600"
          />
          {CONDICIONALIDADES.aceite} *
        </label>
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
        <h4 className="font-semibold">{DADOS_SENSIVEIS.titulo}</h4>
        <p className="text-sm text-gray-700">
          {DADOS_SENSIVEIS.texto}{" "}
          <a href="/privacidade" target="_blank" rel="noopener" className="text-marca-700 underline">
            Leia a política de privacidade
          </a>
          .
        </p>
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{DADOS_SENSIVEIS.aviso}</p>
        <Opcoes
          nome="consentimentoDadosSensiveis"
          valor={dados.consentimentoDadosSensiveis}
          opcoes={[
            ["SIM", DADOS_SENSIVEIS.aceite],
            ["NAO", DADOS_SENSIVEIS.recusa],
          ]}
          onChange={(v) => set("consentimentoDadosSensiveis", v as TriEstado)}
          vertical
        />
      </section>

      <section className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3">
        <h4 className="font-semibold">{USO_IMAGEM.titulo} *</h4>
        <p className="text-sm text-gray-700">{USO_IMAGEM.texto}</p>
        <Opcoes
          nome="autorizacaoImagem"
          valor={dados.autorizacaoImagem}
          opcoes={[
            ["SIM", "Sim, autorizo"],
            ["NAO", "Não autorizo"],
          ]}
          onChange={(v) => set("autorizacaoImagem", v as TriEstado)}
        />
      </section>

      <Campo rotulo={`${ROTULO_NOME_ACEITE} *`}>
        <input
          value={dados.nomeResponsavel}
          onChange={(e) => set("nomeResponsavel", e.target.value)}
          autoComplete="name"
          className="campo"
        />
      </Campo>
    </div>
  );
}

function Secao({
  titulo,
  etapa,
  editar,
  children,
}: {
  titulo: string;
  etapa: number;
  editar: (n: number) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-gray-200 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">{titulo}</h3>
        <button type="button" onClick={() => editar(etapa)} className="text-sm text-marca-700 underline">
          Editar
        </button>
      </div>
      <dl className="grid gap-1 text-sm">{children}</dl>
    </section>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string | undefined }) {
  if (!valor) return null;
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2">
      <dt className="text-gray-500">{rotulo}</dt>
      <dd className="break-words">{valor}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------
// Peças de formulário
// ---------------------------------------------------------------------

function Campo({
  rotulo,
  className = "",
  children,
}: {
  rotulo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1 text-sm font-medium ${className}`}>
      {rotulo}
      {children}
    </label>
  );
}

function Sugestoes({ id, nomes }: { id: string; nomes?: string[] }) {
  if (!nomes?.length) return null;
  return (
    <datalist id={id}>
      {nomes.map((n) => (
        <option key={n} value={n} />
      ))}
    </datalist>
  );
}

function Dica({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-normal text-gray-600">{children}</span>;
}

function Grupo({
  rotulo,
  className = "",
  children,
}: {
  rotulo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={`flex flex-col gap-2 ${className}`}>
      <legend className="mb-1 text-sm font-medium">{rotulo}</legend>
      {children}
    </fieldset>
  );
}

const PILULA =
  "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-gray-500 bg-white px-3 py-2 text-base has-[:checked]:border-marca-600 has-[:checked]:bg-marca-50 has-[:checked]:ring-1 has-[:checked]:ring-marca-600";

function Opcoes({
  nome,
  valor,
  opcoes,
  onChange,
  vertical,
}: {
  nome: string;
  valor: string;
  opcoes: [string, string][];
  onChange: (v: string) => void;
  vertical?: boolean;
}) {
  return (
    <div className={vertical ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
      {opcoes.map(([codigo, rotulo]) => (
        <label key={codigo} className={PILULA}>
          <input
            type="radio"
            name={nome}
            checked={valor === codigo}
            onChange={() => onChange(codigo)}
            className="size-5 accent-marca-600"
          />
          {rotulo}
        </label>
      ))}
    </div>
  );
}

function Marcadores({
  valores,
  rotulos,
  onToggle,
}: {
  valores: string[];
  rotulos: Record<string, string>;
  onToggle: (codigo: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(rotulos).map(([codigo, rotulo]) => (
        <label key={codigo} className={PILULA}>
          <input
            type="checkbox"
            checked={valores.includes(codigo)}
            onChange={() => onToggle(codigo)}
            className="size-5 accent-marca-600"
          />
          {rotulo}
        </label>
      ))}
    </div>
  );
}

function Seletor({
  valor,
  rotulos,
  onChange,
}: {
  valor: string;
  rotulos: Record<string, string>;
  onChange: (v: string) => void;
}) {
  return (
    <select value={valor} onChange={(e) => onChange(e.target.value)} className="campo">
      <option value="">Selecione...</option>
      {Object.entries(rotulos).map(([codigo, rotulo]) => (
        <option key={codigo} value={codigo}>
          {rotulo}
        </option>
      ))}
    </select>
  );
}
