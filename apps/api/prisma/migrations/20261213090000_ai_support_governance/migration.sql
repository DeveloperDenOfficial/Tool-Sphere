-- Normalized AiSupportSlotConfig & AiSupportEventLog tables (GCS parity Module 6)
CREATE TABLE IF NOT EXISTS "ai_support_slot_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slot_number" INTEGER NOT NULL,
  "provider" VARCHAR(48) NOT NULL DEFAULT 'GEMINI',
  "model_name" VARCHAR(120) NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "priority" INTEGER NOT NULL DEFAULT 1,
  "max_tokens" INTEGER NOT NULL DEFAULT 2048,
  "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
  "timeout_ms" INTEGER NOT NULL DEFAULT 15000,
  "fallback_on_error" BOOLEAN NOT NULL DEFAULT true,
  "updated_by_admin" UUID,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_support_slot_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ai_support_slot_configs_slot_number_key" ON "ai_support_slot_configs"("slot_number");

CREATE TABLE IF NOT EXISTS "ai_support_event_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slot_number" INTEGER NOT NULL,
  "provider" VARCHAR(48) NOT NULL,
  "model_name" VARCHAR(120) NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "latency_ms" INTEGER,
  "error" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_support_event_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ai_support_event_logs_created_at_idx" ON "ai_support_event_logs"("created_at" DESC);
