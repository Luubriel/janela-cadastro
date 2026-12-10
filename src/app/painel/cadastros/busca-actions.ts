"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { StatusInscricao, Turno } from "@/generated/prisma/enums";
import { COOKIE_BUSCA } from "@/lib/busca-cadastros";
import { exigirUsuario } from "@/lib/dal";

// O termo de busca (nome ou CPF) não vai para a URL: ficaria no histórico do navegador (computador
// compartilhado) e nos logs de acesso da Vercel (auditoria S-13). O formulário envia por Server Action
// (POST), o termo fica num cookie httpOnly de 10 min restrito a /painel/cadastros e a URL leva só
// os filtros de programa/status/turno e o marcador `q=1`.
const DURACAO_BUSCA_S = 10 * 60;
const CAMINHO = "/painel/cadastros";

const valorDe = (formData: FormData, campo: string, validos: readonly string[]) => {
  const v = String(formData.get(campo) ?? "");
  return validos.includes(v) ? v : "";
};

export async function filtrarCadastros(formData: FormData) {
  await exigirUsuario();
  const termo = String(formData.get("busca") ?? "").trim().slice(0, 100);

  const params = new URLSearchParams();
  for (const [campo, validos] of [
    ["status", Object.values(StatusInscricao)],
    ["turno", Object.values(Turno)],
  ] as const) {
    const v = valorDe(formData, campo, validos);
    if (v) params.set(campo, v);
  }
  // Programa: id de um programa existente (a página confere de novo; um id inválido é ignorado lá).
  const programa = String(formData.get("programa") ?? "");
  if (/^[0-9a-f-]{1,64}$/i.test(programa)) params.set("programa", programa);

  if (formData.get("nis") === "pendente") params.set("nis", "pendente");
  if (formData.get("madres") === "1") params.set("madres", "1");

  const jar = await cookies();
  if (termo) {
    jar.set(COOKIE_BUSCA, termo, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: CAMINHO,
      maxAge: DURACAO_BUSCA_S,
    });
    params.set("q", "1");
  } else {
    jar.set(COOKIE_BUSCA, "", { path: CAMINHO, maxAge: 0 });
  }

  const qs = params.toString();
  redirect(qs ? `${CAMINHO}?${qs}` : CAMINHO);
}
