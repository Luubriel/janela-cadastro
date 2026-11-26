// Proteção dos scripts do ambiente de demonstração (db:deploy:demo e db:seed:demo).
// Roda ANTES de qualquer comando que escreva no banco e aborta se algo não bater.
// Mostra só o host do banco, nunca a URL completa (a URL tem usuário e senha).
//
// Variáveis lidas de .env.demo.local:
//   CONFIRMO_BANCO_DEMO=sim   confirmação explícita de que o arquivo aponta para o banco de DEMO
//   HOST_PRODUCAO=...         host do banco de PRODUÇÃO (ex.: ep-xxxx.sa-east-1.aws.neon.tech)
//   DATABASE_URL / DIRECT_URL strings de conexão do banco de demo

function hostDe(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

// No Neon, o host com pooler é "<endpoint>-pooler.região...": o que identifica o banco é o endpoint.
function endpointDe(host) {
  return host.split(".")[0].replace(/-pooler$/, "");
}

export function verificarBancoDemo(env = process.env) {
  const erros = [];
  if (env.CONFIRMO_BANCO_DEMO !== "sim") {
    erros.push("CONFIRMO_BANCO_DEMO precisa ser exatamente `sim` no .env.demo.local.");
  }
  const hostProducao = (env.HOST_PRODUCAO ?? "").trim().toLowerCase();
  if (!hostProducao) {
    erros.push("Preencha HOST_PRODUCAO no .env.demo.local com o host do banco de PRODUÇÃO (só o host, sem usuário e senha).");
  }

  const hosts = [];
  for (const nome of ["DATABASE_URL", "DIRECT_URL"]) {
    const valor = env[nome];
    if (!valor) {
      if (nome === "DATABASE_URL") erros.push("DATABASE_URL não está definida no .env.demo.local.");
      continue;
    }
    const host = hostDe(valor);
    if (!host) {
      erros.push(`${nome} não é uma URL válida.`);
      continue;
    }
    hosts.push([nome, host]);
    if (hostProducao) {
      const prod = hostProducao.replace(/^https?:\/\//, "").split("/")[0];
      if (host === prod || endpointDe(host) === endpointDe(prod) || host.includes(prod) || prod.includes(host)) {
        erros.push(`${nome} aponta para o host de PRODUÇÃO (${host}). Recusado.`);
      }
    }
  }

  if (erros.length > 0) {
    console.error("Proteção do ambiente de demonstração: operação RECUSADA.");
    for (const e of erros) console.error(` - ${e}`);
    process.exit(1);
  }
  for (const [nome, host] of hosts) console.log(`${nome}: host ${host}`);
  console.log("Proteção ok: o banco não é o de produção e a confirmação foi dada.");
}

// Uso direto: node --env-file=.env.demo.local prisma/guarda-demo.mjs
import { fileURLToPath } from "node:url";
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) verificarBancoDemo();
