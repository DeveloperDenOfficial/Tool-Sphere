-- Complete GCS Admin Parity: Announcements, Alert Recipients, Delivery Logs, SEO Audit Runs, AI Knowledge Governance

CREATE TABLE "announcements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "text" TEXT NOT NULL,
  "link_url" TEXT,
  "link_label" TEXT,
  "type" TEXT NOT NULL DEFAULT 'INFO',
  "priority" INTEGER NOT NULL DEFAULT 0,
  "target_audience" TEXT NOT NULL DEFAULT 'ALL',
  "is_dismissible" BOOLEAN NOT NULL DEFAULT true,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "expires_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "announcements_is_active_priority_idx" ON "announcements"("is_active", "priority" DESC);

CREATE TABLE "alert_recipients" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'EMAIL',
  "severities" TEXT[] NOT NULL DEFAULT ARRAY['WARNING', 'CRITICAL']::TEXT[],
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "alert_recipients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "alert_recipients_email_key" ON "alert_recipients"("email");

CREATE TABLE "delivery_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "channel" TEXT NOT NULL DEFAULT 'EMAIL',
  "recipient" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SENT',
  "error" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "delivery_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "delivery_logs_created_at_idx" ON "delivery_logs"("created_at" DESC);

CREATE TABLE "seo_audit_runs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "live_tools" INTEGER NOT NULL,
  "active_categories" INTEGER NOT NULL,
  "issue_count" INTEGER NOT NULL,
  "issues_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seo_audit_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "seo_audit_runs_created_at_idx" ON "seo_audit_runs"("created_at" DESC);

CREATE TABLE "ai_knowledge_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tool_slug" TEXT,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "author_id" UUID,
  "approved_by" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_knowledge_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_knowledge_items_status_created_at_idx" ON "ai_knowledge_items"("status", "created_at" DESC);
