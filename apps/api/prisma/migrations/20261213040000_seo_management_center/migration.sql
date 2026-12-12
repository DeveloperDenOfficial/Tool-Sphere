-- Additive SEO & AI Search Management Center (GCS parity Module 1)
ALTER TABLE "seo_audit_runs"
  ADD COLUMN IF NOT EXISTS "audit_type" VARCHAR(48) NOT NULL DEFAULT 'FULL_SITE',
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN IF NOT EXISTS "summary_json" JSONB,
  ADD COLUMN IF NOT EXISTS "triggered_by_admin" UUID,
  ADD COLUMN IF NOT EXISTS "completed_at" TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS "seo_route_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "route_pattern" VARCHAR(255) NOT NULL,
  "title" VARCHAR(160),
  "description" VARCHAR(320),
  "canonical_url" VARCHAR(500),
  "robots_directive" VARCHAR(64) NOT NULL DEFAULT 'index, follow',
  "og_title" VARCHAR(160),
  "og_description" VARCHAR(320),
  "og_image_url" TEXT,
  "schema_template" VARCHAR(48),
  "schema_json" JSONB,
  "target_keyword" VARCHAR(160),
  "seo_status" VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  "is_indexable" BOOLEAN NOT NULL DEFAULT true,
  "updated_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_route_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_route_configs_route_pattern_key" ON "seo_route_configs"("route_pattern");

CREATE TABLE IF NOT EXISTS "seo_keywords" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "keyword" VARCHAR(200) NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "target_route" VARCHAR(255) NOT NULL DEFAULT '/',
  "group_name" VARCHAR(100),
  "search_volume" INTEGER,
  "competition" VARCHAR(32),
  "current_position" DOUBLE PRECISION,
  "provider_source" VARCHAR(48),
  "last_synced_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_keywords_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_keywords_keyword_target_route_key" ON "seo_keywords"("keyword", "target_route");
CREATE INDEX IF NOT EXISTS "seo_keywords_target_route_idx" ON "seo_keywords"("target_route");

CREATE TABLE IF NOT EXISTS "seo_integrations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "provider" VARCHAR(48) NOT NULL,
  "display_name" VARCHAR(100) NOT NULL,
  "is_connected" BOOLEAN NOT NULL DEFAULT false,
  "property_key" VARCHAR(255),
  "scopes_json" JSONB,
  "status" VARCHAR(32) NOT NULL DEFAULT 'DISCONNECTED',
  "last_sync_at" TIMESTAMPTZ,
  "last_sync_error" TEXT,
  "config_json" JSONB,
  "updated_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_integrations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_integrations_provider_key" ON "seo_integrations"("provider");

CREATE TABLE IF NOT EXISTS "seo_metric_snapshots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "provider" VARCHAR(48) NOT NULL,
  "property_key" VARCHAR(255) NOT NULL,
  "metric_date" DATE NOT NULL,
  "dimension_type" VARCHAR(48) NOT NULL,
  "dimension_value" VARCHAR(500) NOT NULL,
  "clicks" INTEGER,
  "impressions" INTEGER,
  "ctr" DOUBLE PRECISION,
  "avg_position" DOUBLE PRECISION,
  "sessions" INTEGER,
  "users" INTEGER,
  "metrics_json" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_metric_snapshots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_metric_snapshots_unique_key"
  ON "seo_metric_snapshots"("provider", "property_key", "metric_date", "dimension_type", "dimension_value");
CREATE INDEX IF NOT EXISTS "seo_metric_snapshots_provider_metric_date_idx" ON "seo_metric_snapshots"("provider", "metric_date");

CREATE TABLE IF NOT EXISTS "seo_entity_overrides" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "entity_type" VARCHAR(24) NOT NULL,
  "entity_id" VARCHAR(128) NOT NULL,
  "is_indexable" BOOLEAN NOT NULL DEFAULT false,
  "custom_title" VARCHAR(160),
  "custom_description" VARCHAR(320),
  "reason" VARCHAR(300),
  "updated_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_entity_overrides_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_entity_overrides_entity_type_entity_id_key" ON "seo_entity_overrides"("entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "seo_entity_overrides_entity_type_is_indexable_idx" ON "seo_entity_overrides"("entity_type", "is_indexable");

CREATE TABLE IF NOT EXISTS "seo_revisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "revision_type" VARCHAR(32) NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "is_last_known_good" BOOLEAN NOT NULL DEFAULT false,
  "note" VARCHAR(300),
  "published_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_revisions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "seo_revisions_is_last_known_good_created_at_idx" ON "seo_revisions"("is_last_known_good", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "seo_technical_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "key" VARCHAR(48) NOT NULL,
  "robots_extra" TEXT NOT NULL DEFAULT '',
  "llms_txt" TEXT NOT NULL DEFAULT '',
  "publishing_paused" BOOLEAN NOT NULL DEFAULT false,
  "updated_by_admin" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_technical_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "seo_technical_configs_key_key" ON "seo_technical_configs"("key");
