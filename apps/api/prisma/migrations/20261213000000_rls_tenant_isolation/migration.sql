-- Provision non-superuser runtime role for tenant-isolated workspace transactions
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'toolsphere_app') THEN
    CREATE ROLE toolsphere_app NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO toolsphere_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO toolsphere_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO toolsphere_app;

-- Enable & force Row-Level Security across all workspace-scoped tables
ALTER TABLE "tool_executions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tool_executions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tool_executions_tenant_isolation" ON "tool_executions";
CREATE POLICY "tool_executions_tenant_isolation" ON "tool_executions"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "saved_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saved_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "saved_items_tenant_isolation" ON "saved_items";
CREATE POLICY "saved_items_tenant_isolation" ON "saved_items"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "stored_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stored_files" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "stored_files_tenant_isolation" ON "stored_files";
CREATE POLICY "stored_files_tenant_isolation" ON "stored_files"
  USING (
    "workspace_id" IS NULL
    OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  )
  WITH CHECK (
    "workspace_id" IS NULL
    OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  );

ALTER TABLE "credit_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_accounts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "credit_accounts_tenant_isolation" ON "credit_accounts";
CREATE POLICY "credit_accounts_tenant_isolation" ON "credit_accounts"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscriptions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "subscriptions_tenant_isolation" ON "subscriptions";
CREATE POLICY "subscriptions_tenant_isolation" ON "subscriptions"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_keys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "api_keys_tenant_isolation" ON "api_keys";
CREATE POLICY "api_keys_tenant_isolation" ON "api_keys"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "webhook_endpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_endpoints" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "webhook_endpoints_tenant_isolation" ON "webhook_endpoints";
CREATE POLICY "webhook_endpoints_tenant_isolation" ON "webhook_endpoints"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "workspace_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workspace_members" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspace_members_tenant_isolation" ON "workspace_members";
CREATE POLICY "workspace_members_tenant_isolation" ON "workspace_members"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE "workspace_invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workspace_invitations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workspace_invitations_tenant_isolation" ON "workspace_invitations";
CREATE POLICY "workspace_invitations_tenant_isolation" ON "workspace_invitations"
  USING ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK ("workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);
