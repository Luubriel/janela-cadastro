import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { DATA_POLITICA, VERSAO_POLITICA } from "@/lib/termos";

export const metadata: Metadata = {
  title: "Política de privacidade",
  robots: { index: false, follow: false },
};

export default function PaginaPrivacidade() {
  return (
    <main className="flex flex-1 justify-center px-4 py-6 sm:py-12">
      <article className="h-fit w-full max-w-2xl rounded-2xl border border-gray-200 border-t-4 border-t-marca-500 bg-white p-4 shadow-md sm:p-8">
        <div className="flex items-center gap-3">
          <Logo largura={64} priority className="h-auto w-16 shrink-0" />
          <p className="text-sm font-medium text-marca-700">Associação Janela para o Futuro</p>
        </div>
        <h1 className="mt-1 text-2xl font-semibold">Política de privacidade</h1>
        <p className="mt-1 text-sm text-gray-600">
          Última atualização: {DATA_POLITICA} · versão {VERSAO_POLITICA}
        </p>
        <p className="mt-4 text-gray-700">
          Aqui explicamos, em linguagem simples, como cuidamos dos seus dados no cadastro da ONG, de acordo
          com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
        </p>

        <Secao titulo="1. Quem é responsável pelos seus dados">
          <p>
            A <strong>Associação Janela para o Futuro</strong>, de Taboão da Serra/SP, é a controladora dos
            dados: é ela quem decide como eles são usados. Para falar sobre os seus dados, use os contatos da
            seção 8.
          </p>
        </Secao>

        <Secao titulo="2. Quais dados coletamos e para quê">
          <p>
            Coletamos os dados da ficha de cadastro, preenchida pelo(a) responsável pela família: identificação
            (nome, data de nascimento, documentos como CPF e NIS, telefone, e-mail e endereço), composição da
            família, situação de moradia e renda, documentos que a pessoa possui, convivência e saúde. Também
            registramos dados das pessoas da família citadas na ficha (nome, parentesco, data de nascimento e se
            trabalha) e, das crianças que vão participar das atividades, a escola, a série, os turnos, o NIS,
            a condição de saúde ou alergia e o motivo da procura. Antes do cadastro, guardamos os dados da triagem de quem demonstra interesse,
            preenchida pela própria pessoa no formulário &quot;Quero participar&quot; ou pela equipe: nome, telefone,
            CEP, cidade, bairro, como conheceu a ONG, o que procura (se a pessoa quiser contar) e a decisão da
            equipe. Para evitar envios em massa nesse formulário, guardamos por até 24 horas um código gerado a
            partir do endereço de internet (IP) de quem envia, e não o endereço em si. Usamos esses
            dados para avaliar a participação nos programas sociais da ONG (por exemplo, o SCFV, o Decolagem e o
            Programa do Leite), organizar o atendimento, os turnos e os grupos, e prestar contas do nosso trabalho.
          </p>
        </Secao>

        <Secao titulo="3. Dados sensíveis e dados de crianças">
          <p>
            Saúde, deficiência, etnia e identidade de gênero são dados sensíveis (LGPD, art. 11). Só os guardamos
            se você der um consentimento específico no cadastro. Se não aceitar, esses campos não são salvos e o
            cadastro segue normalmente. Mesmo depois do cadastro, você pode retirar esse consentimento: os dados
            sensíveis são então apagados da ficha. Se quiser voltar a informá-los, um novo consentimento é
            registrado.
          </p>
          <p>
            Há uma exceção: a <strong>condição de saúde ou alergia das crianças</strong> que participam das
            atividades, que também é um dado sensível, é guardada, vista pela equipe e impressa na ficha mesmo sem
            esse consentimento, para proteger a vida e a segurança da criança (LGPD, art. 11, II, &quot;e&quot;, e
            art. 14). Retirar o consentimento não apaga essa informação.
          </p>
          <p>
            Os dados de crianças e adolescentes são tratados no melhor interesse deles (LGPD, art. 14, e ECA).
            Quem informa esses dados e dá os consentimentos é o responsável legal, na ficha da família. O motivo
            da procura da criança (as situações que dão prioridade no SCFV, o Serviço de Convivência e
            Fortalecimento de Vínculos) é uma informação sigilosa: só a equipe vê, só na ficha, e cada acesso fica
            registrado. A autorização de uso de imagem é respondida uma vez pelo responsável (sim ou não) e vale
            para ele e para as crianças da família; dizer &quot;não&quot; não afeta o atendimento.
          </p>
        </Secao>

        <Secao titulo="4. Quem tem acesso">
          <p>
            Só a equipe da ONG que tem login no sistema (administradores e colaboradores). As observações
            técnicas de vulnerabilidade sociofamiliar são vistas só por essa equipe logada; exportar os dados,
            excluir ou anonimizar um cadastro e gerenciar os acessos são tarefas só dos administradores.
          </p>
        </Secao>

        <Secao titulo="5. Com quem compartilhamos e quem trata os dados por nós">
          <p>
            Para participantes do Decolagem que também entram no programa da parceira Gerando Falcões, a ONG pode
            lançar os dados no sistema dela. Não vendemos nem alugamos dados para ninguém.
          </p>
          <p>Para o sistema funcionar, usamos três serviços de terceiros (operadores), que tratam dados só para esse fim:</p>
          <ul className="list-disc pl-5">
            <li>
              <strong>Vercel</strong>: hospedagem do sistema (o programa que você acessa). Processa as suas
              requisições e guarda registros técnicos de acesso. O sistema é executado em servidores no Brasil
              (São Paulo).
            </li>
            <li>
              <strong>Neon</strong>: banco de dados, onde ficam guardadas as fichas, as triagens e o histórico de
              consentimentos. O banco fica na região de São Paulo (AWS).
            </li>
            <li>
              <strong>ViaCEP</strong>: serviço público de consulta de CEP. Ao digitar o CEP no formulário, o seu
              navegador consulta o ViaCEP diretamente, e só o CEP é enviado, nenhum outro dado. Se preferir, você
              pode preencher o endereço à mão.
            </li>
          </ul>
          <p>
            A Vercel e a Neon são empresas dos Estados Unidos; por isso pode haver tratamento ou acesso técnico
            fora do Brasil, sob as garantias contratuais dessas empresas (LGPD, art. 33).
          </p>
        </Secao>

        <Secao titulo="6. Como protegemos">
          <p>
            As senhas da equipe são guardadas de forma protegida (hash), o acesso ao painel exige login,
            cada pessoa vê só o que o seu papel permite, e as ações importantes ficam registradas em um
            histórico de auditoria. A conexão é protegida por HTTPS e a sessão da equipe expira por inatividade. Os
            links de cadastro são individuais, valem por poucos dias e só podem ser usados uma vez. O formulário
            &quot;Quero participar&quot; aceita poucos envios por hora de uma mesma conexão.
          </p>
        </Secao>

        <Secao titulo="7. Por quanto tempo guardamos">
          <p>
            Guardamos os dados enquanto a família participa da ONG e, depois do desligamento, por{" "}
            <strong>10 anos</strong>, prazo informado pela Associação para a prestação de contas e o cumprimento
            de obrigações legais. Passado esse prazo, os dados são apagados ou anonimizados. Fichas em papel
            seguem o mesmo prazo e, depois dele, são destruídas.
          </p>
        </Secao>

        <Secao titulo="8. Seus direitos">
          <p>
            Você pode, a qualquer momento (LGPD, art. 18): saber quais dados temos sobre você e pedir uma cópia;
            corrigir dados incorretos; pedir a exclusão dos dados; e retirar um consentimento que tenha dado
            (inclusive o de dados sensíveis e o de uso de imagem).
          </p>
          <p>
            Ao pedir a exclusão, o administrador do sistema escolhe uma das duas formas: <strong>anonimizar</strong>{" "}
            o cadastro (apagamos nome, documentos, contatos, endereço, informações de saúde, família e
            observações; ficam apenas a inscrição e dados gerais, como bairro, cidade e ano de nascimento, sem
            nenhuma ligação com você) ou <strong>excluir definitivamente</strong> tudo o que está ligado ao seu
            cadastro. Nos dois casos os consentimentos deixam de valer e o registro de auditoria guarda apenas
            que a ação ocorreu, sem seus dados.
          </p>
          <p>
            Durante o prazo de guarda da seção 7, alguns dados precisam ficar com a ONG por obrigação legal ou de
            prestação de contas. Nesse caso, o pedido de exclusão é atendido pela <strong>anonimização</strong>:
            tudo o que identifica você é apagado, e sobra só o necessário para os números da ONG, sem como saber
            que era você. Se for esse o caso, a resposta ao seu pedido explica o motivo.
          </p>
          <p>Para fazer qualquer pedido sobre os seus dados, fale com a Associação Janela para o Futuro:</p>
          <ul className="list-disc pl-5">
            <li>
              e-mail:{" "}
              <a href="mailto:janelaparaofuturo@janelaparaofuturo.org.br" className="break-all text-marca-700 underline">
                janelaparaofuturo@janelaparaofuturo.org.br
              </a>
            </li>
            <li>
              telefone ou WhatsApp:{" "}
              <a href="tel:+5511967600745" className="text-marca-700 underline">
                (11) 96760-0745
              </a>
            </li>
            <li>ou pessoalmente, com a equipe da ONG.</li>
          </ul>
        </Secao>

        <p className="mt-8 text-sm">
          <Link href="/" className="text-marca-700 underline">
            ← Página inicial
          </Link>
        </p>
      </article>
    </main>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 flex flex-col gap-2 text-gray-700">
      <h2 className="text-lg font-semibold text-gray-900">{titulo}</h2>
      {children}
    </section>
  );
}
