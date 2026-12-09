# Rollback & Incident Runbook (§21)

## 1. Application Rollback (Render)
1. Open the Render dashboard for `toolsphere-api`, `toolsphere-web`, or `toolsphere-admin`.
2. Select the previous known-good release tag in **Deploys** and click **Rollback to this deploy**.
3. Verify `/api/v1/health` returns `200 OK` and check Cloudflare cache purge if public ISR routes were affected.

## 2. Database Migration Safety
- Follow **expand-and-contract**: never drop columns or tables in the same release that removes application references.
- If a migration fails mid-deploy, restore from the pre-deploy Neon branch snapshot before rolling back application containers.
