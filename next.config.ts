import type { NextConfig } from "next";

// Content-Security-Policy SEM nonce (guia "Without Nonces" do Next 16): com nonce, todas as páginas
// teriam de ser renderizadas a cada requisição (inclusive as estáticas) e o proxy passaria a rodar em
// todas as rotas. O Next injeta scripts inline (hidratação), então `script-src` precisa de
// 'unsafe-inline'; é a única concessão. Em compensação o resto fica fechado: nada de scripts de outros
// domínios, `object-src 'none'`, `frame-ancestors 'none'` e `connect-src` só para o próprio site e ViaCEP
// (o formulário consulta o CEP pelo navegador). Em desenvolvimento o React precisa de 'unsafe-eval'.
const emDesenvolvimento = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${emDesenvolvimento ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://viacep.com.br",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(emDesenvolvimento ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const cabecalhosDeSeguranca = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // A página do convite define `referrer: no-referrer` por metadata (o token vai na URL) e continua valendo.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nada de câmera, microfone, localização etc. A cópia do link do convite usa a área de transferência.
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), clipboard-write=(self)",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosDeSeguranca }];
  },
  // Cache Components fica desligado de propósito: o sistema é um painel interno
  // com dados pessoais, então todas as páginas são renderizadas a cada acesso
  // (sem cache de dados de atendidos no servidor ou no navegador).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
