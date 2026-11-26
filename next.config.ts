import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
