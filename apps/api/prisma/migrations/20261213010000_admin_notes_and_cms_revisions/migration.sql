-- Additive tables for Admin User Notes (Phase 3) and CMS Page Revisions (Phase 5)

CREATE TABLE "admin_notes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "target_user_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "note" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "admin_notes_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "admin_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "admin_notes_target_user_id_created_at_idx" ON "admin_notes"("target_user_id", "created_at");

CREATE TABLE "cms_page_revisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "page_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "body_md" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "author_id" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cms_page_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cms_page_revisions_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "cms_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "cms_page_revisions_page_id_created_at_idx" ON "cms_page_revisions"("page_id", "created_at");
