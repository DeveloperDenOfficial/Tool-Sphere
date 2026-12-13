-- Normalized SystemVariable & EmailDeliveryLog tables (GCS parity Module 4)
CREATE TABLE IF NOT EXISTS "system_variables" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(120) NOT NULL,
  "value" TEXT NOT NULL,
  "value_type" VARCHAR(24) NOT NULL DEFAULT 'STRING',
  "category" VARCHAR(48) NOT NULL DEFAULT 'GENERAL',
  "description" VARCHAR(300),
  "is_public" BOOLEAN NOT NULL DEFAULT false,
  "updated_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "system_variables_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "system_variables_key_key" ON "system_variables"("key");
CREATE INDEX IF NOT EXISTS "system_variables_category_idx" ON "system_variables"("category");

CREATE TABLE IF NOT EXISTS "email_delivery_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "provider" VARCHAR(32) NOT NULL DEFAULT 'RESEND',
  "to_email" VARCHAR(254) NOT NULL,
  "subject" VARCHAR(255) NOT NULL,
  "status" VARCHAR(24) NOT NULL,
  "message_id" VARCHAR(160),
  "error" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_delivery_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "email_delivery_logs_created_at_idx" ON "email_delivery_logs"("created_at" DESC);
