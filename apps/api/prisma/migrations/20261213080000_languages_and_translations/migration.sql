-- Normalized LanguagePack & TranslationEntry tables (GCS parity Module 5)
CREATE TABLE IF NOT EXISTS "language_packs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" VARCHAR(16) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "native_name" VARCHAR(80) NOT NULL,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "is_enabled" BOOLEAN NOT NULL DEFAULT true,
  "direction" VARCHAR(8) NOT NULL DEFAULT 'ltr',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "language_packs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "language_packs_code_key" ON "language_packs"("code");

CREATE TABLE IF NOT EXISTS "translation_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "pack_id" UUID NOT NULL,
  "key" VARCHAR(160) NOT NULL,
  "value" TEXT NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "translation_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "translation_entries_pack_id_fkey"
    FOREIGN KEY ("pack_id") REFERENCES "language_packs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "translation_entries_pack_id_key_key" ON "translation_entries"("pack_id", "key");
CREATE INDEX IF NOT EXISTS "translation_entries_pack_id_idx" ON "translation_entries"("pack_id");
