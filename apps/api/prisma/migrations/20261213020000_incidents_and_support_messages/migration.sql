-- Additive tables for Support Thread Messages (Phase 7) and Monitoring Incidents (Phase 7)

CREATE TABLE "support_messages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "ticket_id" UUID NOT NULL,
  "sender_role" TEXT NOT NULL,
  "sender_id" UUID,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "support_messages_ticket_id_created_at_idx" ON "support_messages"("ticket_id", "created_at");

CREATE TABLE "monitoring_incidents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "severity" TEXT NOT NULL DEFAULT 'WARNING',
  "source" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "details" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "resolved_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "monitoring_incidents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "monitoring_incidents_status_created_at_idx" ON "monitoring_incidents"("status", "created_at" DESC);
