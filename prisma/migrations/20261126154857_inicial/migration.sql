-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('ADMIN', 'TECNICO', 'EQUIPE');

-- CreateEnum
CREATE TYPE "Programa" AS ENUM ('MULHERES', 'FAMILIAS', 'MAIS_50');

-- CreateEnum
CREATE TYPE "OrigemInteresse" AS ENUM ('SITE', 'WHATSAPP', 'INDICACAO', 'PRESENCIAL', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusTriagem" AS ENUM ('PENDENTE', 'APROVADA', 'FORA_DA_AREA', 'LISTA_ESPERA', 'RECUSADA');

-- CreateEnum
CREATE TYPE "Escolaridade" AS ENUM ('NAO_ALFABETIZADO', 'FUNDAMENTAL_INCOMPLETO', 'FUNDAMENTAL_COMPLETO', 'MEDIO_INCOMPLETO', 'MEDIO_COMPLETO', 'SUPERIOR_INCOMPLETO', 'SUPERIOR_COMPLETO', 'POS_GRADUACAO');

-- CreateEnum
CREATE TYPE "EstadoCivil" AS ENUM ('SOLTEIRO', 'CASADO', 'UNIAO_ESTAVEL', 'DIVORCIADO', 'VIUVO');

-- CreateEnum
CREATE TYPE "IdentidadeGenero" AS ENUM ('HOMEM_CIS', 'HOMEM_TRANS', 'MULHER_CIS', 'MULHER_TRANS', 'NAO_BINARIO', 'PREFIRO_NAO_DECLARAR');

-- CreateEnum
CREATE TYPE "Etnia" AS ENUM ('BRANCA', 'PRETA', 'PARDA', 'AMARELA', 'INDIGENA', 'PREFIRO_NAO_DECLARAR');

-- CreateEnum
CREATE TYPE "VinculosFamiliares" AS ENUM ('BOM', 'FRAGILIZADOS', 'ROMPIDOS');

-- CreateEnum
CREATE TYPE "Moradia" AS ENUM ('PROPRIA', 'ALUGADA', 'OUTRO');

-- CreateEnum
CREATE TYPE "SimNao" AS ENUM ('SIM', 'NAO', 'NAO_SE_APLICA');

-- CreateEnum
CREATE TYPE "OrigemCadastro" AS ENUM ('CONVITE', 'PAINEL');

-- CreateEnum
CREATE TYPE "Turno" AS ENUM ('MANHA', 'TARDE');

-- CreateEnum
CREATE TYPE "StatusInscricao" AS ENUM ('PRE_INSCRITA', 'ATIVA', 'LISTA_ESPERA', 'DESLIGADA');

-- CreateEnum
CREATE TYPE "TipoConsentimento" AS ENUM ('CONDICIONALIDADES', 'DADOS_SENSIVEIS', 'USO_IMAGEM');

-- CreateEnum
CREATE TYPE "TipoOpcao" AS ENUM ('CRAS', 'UBS', 'BAIRRO_ATENDIDO');

-- CreateTable
CREATE TABLE "usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "Papel" NOT NULL DEFAULT 'EQUIPE',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessao" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "triagem" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "cep" TEXT,
    "bairro" TEXT,
    "programa" "Programa" NOT NULL,
    "origem" "OrigemInteresse" NOT NULL DEFAULT 'PRESENCIAL',
    "status" "StatusTriagem" NOT NULL DEFAULT 'PENDENTE',
    "observacao" TEXT,
    "avaliadoPorId" TEXT,
    "avaliadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "triagem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "convite" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "programa" "Programa" NOT NULL,
    "triagemId" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "pessoaId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pessoa" (
    "id" TEXT NOT NULL,
    "nomeCompleto" TEXT NOT NULL,
    "nomeSocial" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "uf" TEXT,
    "telefonePrincipal" TEXT NOT NULL,
    "telefoneSecundario" TEXT,
    "principalWhatsapp" BOOLEAN NOT NULL DEFAULT true,
    "email" TEXT,
    "dataNascimento" DATE NOT NULL,
    "escolaridade" "Escolaridade",
    "estadoCivil" "EstadoCivil",
    "rg" TEXT,
    "cpf" TEXT,
    "cidadeNascimento" TEXT,
    "identidadeGenero" "IdentidadeGenero",
    "etnia" "Etnia",
    "trabalha" BOOLEAN,
    "ocupacao" TEXT,
    "vinculosFamiliares" "VinculosFamiliares",
    "redeApoio" TEXT[],
    "redeApoioOutros" TEXT,
    "crasReferencia" TEXT,
    "recebeBeneficio" BOOLEAN,
    "beneficios" TEXT[],
    "beneficiosOutros" TEXT,
    "rendaFamiliarTotal" DECIMAL(10,2),
    "moradia" "Moradia",
    "moradiaOutro" TEXT,
    "instalacoes" TEXT[],
    "meioTransporte" TEXT[],
    "gastoTransporte" DECIMAL(10,2),
    "despesasMensais" DECIMAL(10,2),
    "docCertidaoNascimento" "SimNao",
    "docIdentidadeFoto" "SimNao",
    "docCpf" "SimNao",
    "docCtps" "SimNao",
    "docTituloEleitor" "SimNao",
    "docAlistamentoMilitar" "SimNao",
    "docCartaoSus" "SimNao",
    "lazer" TEXT,
    "gruposParticipa" TEXT[],
    "gruposOutros" TEXT,
    "problemaSaude" BOOLEAN,
    "problemaSaudeQual" TEXT,
    "deficiencia" BOOLEAN,
    "deficienciaQual" TEXT,
    "ubsReferencia" TEXT,
    "escola" TEXT,
    "serie" TEXT,
    "origemCadastro" "OrigemCadastro" NOT NULL DEFAULT 'PAINEL',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membro_familiar" (
    "id" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "parentesco" TEXT NOT NULL,
    "dataNascimento" DATE,
    "trabalha" BOOLEAN,
    "renda" DECIMAL(10,2),

    CONSTRAINT "membro_familiar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscricao" (
    "id" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "programa" "Programa" NOT NULL,
    "ano" INTEGER NOT NULL,
    "turno" "Turno",
    "status" "StatusInscricao" NOT NULL DEFAULT 'PRE_INSCRITA',
    "cadastradaGerandoFalcoesEm" TIMESTAMP(3),
    "aprovadoPorId" TEXT,
    "aprovadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inscricao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consentimento" (
    "id" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "tipo" "TipoConsentimento" NOT NULL,
    "versaoTermo" TEXT NOT NULL,
    "aceito" BOOLEAN NOT NULL,
    "nomeResponsavel" TEXT NOT NULL,
    "aceitoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revogadoEm" TIMESTAMP(3),

    CONSTRAINT "consentimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observacao_tecnica" (
    "id" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "observacao_tecnica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opcao_lista" (
    "id" TEXT NOT NULL,
    "tipo" "TipoOpcao" NOT NULL,
    "nome" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "opcao_lista_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_auditoria" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "acao" TEXT NOT NULL,
    "entidade" TEXT,
    "entidadeId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessao_tokenHash_key" ON "sessao"("tokenHash");

-- CreateIndex
CREATE INDEX "sessao_usuarioId_idx" ON "sessao"("usuarioId");

-- CreateIndex
CREATE INDEX "triagem_status_idx" ON "triagem"("status");

-- CreateIndex
CREATE UNIQUE INDEX "convite_tokenHash_key" ON "convite"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "convite_pessoaId_key" ON "convite"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "pessoa_cpf_key" ON "pessoa"("cpf");

-- CreateIndex
CREATE INDEX "pessoa_nomeCompleto_idx" ON "pessoa"("nomeCompleto");

-- CreateIndex
CREATE INDEX "membro_familiar_pessoaId_idx" ON "membro_familiar"("pessoaId");

-- CreateIndex
CREATE INDEX "inscricao_programa_ano_status_idx" ON "inscricao"("programa", "ano", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inscricao_pessoaId_programa_ano_key" ON "inscricao"("pessoaId", "programa", "ano");

-- CreateIndex
CREATE INDEX "consentimento_pessoaId_tipo_idx" ON "consentimento"("pessoaId", "tipo");

-- CreateIndex
CREATE INDEX "observacao_tecnica_pessoaId_idx" ON "observacao_tecnica"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "opcao_lista_tipo_nome_key" ON "opcao_lista"("tipo", "nome");

-- CreateIndex
CREATE INDEX "log_auditoria_entidade_entidadeId_idx" ON "log_auditoria"("entidade", "entidadeId");

-- AddForeignKey
ALTER TABLE "sessao" ADD CONSTRAINT "sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_avaliadoPorId_fkey" FOREIGN KEY ("avaliadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_triagemId_fkey" FOREIGN KEY ("triagemId") REFERENCES "triagem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_familiar" ADD CONSTRAINT "membro_familiar_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricao" ADD CONSTRAINT "inscricao_aprovadoPorId_fkey" FOREIGN KEY ("aprovadoPorId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consentimento" ADD CONSTRAINT "consentimento_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacao_tecnica" ADD CONSTRAINT "observacao_tecnica_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observacao_tecnica" ADD CONSTRAINT "observacao_tecnica_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "log_auditoria" ADD CONSTRAINT "log_auditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
