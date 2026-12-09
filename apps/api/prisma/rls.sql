-- Defense-in-depth PostgreSQL Row-Level Security policies for tenant-scoped tables.
-- Note: Runtime connections MUST use a NOBYPASSRLS role (e.g., toolsphere_app).

ALTER TABLE tool_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_executions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tool_executions_tenant_isolation ON tool_executions;
CREATE POLICY tool_executions_tenant_isolation ON tool_executions
  USING (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_items FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS saved_items_tenant_isolation ON saved_items;
CREATE POLICY saved_items_tenant_isolation ON saved_items
  USING (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);

ALTER TABLE stored_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE stored_files FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stored_files_tenant_isolation ON stored_files;
CREATE POLICY stored_files_tenant_isolation ON stored_files
  USING (
    workspace_id IS NULL
    OR workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  )
  WITH CHECK (
    workspace_id IS NULL
    OR workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid
  );
