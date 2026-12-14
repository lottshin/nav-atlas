-- Existing PostgreSQL installations only. Apply before deploying the new client:
-- npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade-link-presentation.sql
-- File storage needs no upgrade. Existing records fall back to automatic artwork and translations.
ALTER TABLE "Link"
  ADD COLUMN IF NOT EXISTS "titleEn" TEXT,
  ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT,
  ADD COLUMN IF NOT EXISTS "coverUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "illustration" TEXT;
