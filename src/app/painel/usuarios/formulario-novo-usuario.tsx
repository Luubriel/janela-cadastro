"use client";

import { useActionState, useRef } from "react";
import { REGRA_NOME_USUARIO, sugerirNomeUsuario } from "@/lib/nome-usuario";
import { PAPEIS_ATRIBUIVEIS, ROTULO_PAPEL } from "@/lib/rotulos";
import { criarUsuario } from "./actions";

export function FormularioNovoUsuario() {
  const [estado, acao, enviando] = useActionState(criarUsuario, undefined);
  const campoUsuario = useRef<HTMLInputElement>(null);

  return (
    // key: após sucesso o formulário é remontado e os campos (inclusive a senha) são limpos.
    <form
      key={estado?.sucesso ?? "form"}
      action={acao}
      className="grid gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2"
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome
        <input
          name="nome"
          required
          defaultValue={estado?.valores?.nome}
          className="campo"
          // Sugere o nome de usuário (nome.sobrenome) se o campo ainda estiver vazio.
          onBlur={(e) => {
            const campo = campoUsuario.current;
            if (campo && !campo.value) campo.value = sugerirNomeUsuario(e.currentTarget.value);
          }}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Usuário (para entrar no sistema)
        <input
          ref={campoUsuario}
          name="usuario"
          required
          minLength={3}
          maxLength={40}
          pattern="[a-z0-9._\-]{3,40}"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          placeholder="ex.: elisangela.silva"
          title={REGRA_NOME_USUARIO}
          aria-describedby="regra-usuario"
          defaultValue={estado?.valores?.usuario}
          className="campo"
        />
        <span id="regra-usuario" className="text-xs font-normal text-gray-600">
          {REGRA_NOME_USUARIO}
        </span>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        E-mail (opcional)
        <input
          name="email"
          type="email"
          autoComplete="off"
          defaultValue={estado?.valores?.email}
          className="campo"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Papel
        <select
          name="papel"
          required
          defaultValue={estado?.valores?.papel || "COLABORADOR"}
          className="campo"
        >
          {PAPEIS_ATRIBUIVEIS.map((p) => (
            <option key={p} value={p}>
              {ROTULO_PAPEL[p]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Senha inicial (mínimo 10 caracteres)
        <input
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          className="campo"
        />
      </label>

      <p className="text-sm text-gray-600 sm:col-span-2">
        <strong>Administrador</strong>: tudo, inclusive usuários, programas, listas, exportação, exclusão e
        anonimização. <strong>Colaborador</strong>: cadastros, triagem, vagas e observações técnicas.
      </p>

      <div className="flex flex-col gap-3 sm:col-span-2">
        {estado?.erro && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {estado.erro}
          </p>
        )}
        {estado?.sucesso && (
          <p role="status" className="rounded-md bg-sucesso-50 px-3 py-2 text-sm text-sucesso-800">
            {estado.sucesso}
          </p>
        )}
        <div>
          <button type="submit" disabled={enviando} className="botao-primario">
            {enviando ? "Criando..." : "Criar usuário"}
          </button>
        </div>
      </div>
    </form>
  );
}
