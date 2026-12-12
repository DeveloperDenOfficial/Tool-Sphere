-- Normalized MonitoringAlertConfig singleton (GCS parity Module 3)
CREATE TABLE IF NOT EXISTS "monitoring_alert_configs" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "min_severity" VARCHAR(24) NOT NULL DEFAULT 'WARNING',
  "cooldown_minutes" INTEGER NOT NULL DEFAULT 15,
  "notify_on_resolve" BOOLEAN NOT NULL DEFAULT true,
  "categories_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updated_by_admin" UUID,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "monitoring_alert_configs_pkey" PRIMARY KEY ("id")
);
