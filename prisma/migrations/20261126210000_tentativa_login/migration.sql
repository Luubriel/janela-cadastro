-- CreateTable
CREATE TABLE "tentativa_login" (
    "id" TEXT NOT NULL,
    "emailHash" TEXT NOT NULL,
    "ip" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tentativa_login_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tentativa_login_emailHash_criadoEm_idx" ON "tentativa_login"("emailHash", "criadoEm");

-- CreateIndex
CREATE INDEX "tentativa_login_ip_criadoEm_idx" ON "tentativa_login"("ip", "criadoEm");

-- CreateIndex
CREATE INDEX "tentativa_login_criadoEm_idx" ON "tentativa_login"("criadoEm");
