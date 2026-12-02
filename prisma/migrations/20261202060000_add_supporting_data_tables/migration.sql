CREATE TABLE IF NOT EXISTS "SupportingDataTemplate" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "pillarId" TEXT NOT NULL,
    "programTitle" TEXT NOT NULL,
    "namaData" TEXT NOT NULL,
    "namaTabelDwh" TEXT NOT NULL,
    "kelompok" TEXT NOT NULL,
    "deskripsi" TEXT,
    "columns" JSONB NOT NULL,
    "latestRows" JSONB,
    "latestFileName" TEXT,
    "latestUploadedAt" TIMESTAMP(3),
    "uploadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportingDataTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SupportingDataTemplate_namaTabelDwh_key" ON "SupportingDataTemplate"("namaTabelDwh");
CREATE INDEX IF NOT EXISTS "SupportingDataTemplate_cardId_idx" ON "SupportingDataTemplate"("cardId");
CREATE INDEX IF NOT EXISTS "SupportingDataTemplate_pillarId_idx" ON "SupportingDataTemplate"("pillarId");

CREATE TABLE IF NOT EXISTS "SupportingDataUpload" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "namaData" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportingDataUpload_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SupportingDataUpload_templateId_idx" ON "SupportingDataUpload"("templateId");
CREATE INDEX IF NOT EXISTS "SupportingDataUpload_createdAt_idx" ON "SupportingDataUpload"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SupportingDataUpload_templateId_fkey'
  ) THEN
    ALTER TABLE "SupportingDataUpload"
      ADD CONSTRAINT "SupportingDataUpload_templateId_fkey"
      FOREIGN KEY ("templateId") REFERENCES "SupportingDataTemplate"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
