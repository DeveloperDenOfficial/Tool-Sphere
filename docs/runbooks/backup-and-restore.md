# Backup & Restore Runbook (§20)

## 1. Automated Encrypted Database Backups
- **Target:** Independent Cloudflare R2 bucket (`toolsphere-backups-prod`).
- **Command (Direct Connection, never pooled):**
  ```bash
  pg_dump "$DIRECT_DATABASE_URL" --format=custom --no-owner --no-acl \
    | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_KEY \
    > "toolsphere-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
  ```
- **Retention:** 30 daily snapshots + 12 monthly snapshots.

## 2. Pre-Launch Restore Drill (Mandatory)
1. Provision a fresh Neon branch (`restore-drill`).
2. Download the latest `.dump.enc` from R2 and decrypt:
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY \
     -in latest.dump.enc -out latest.dump
   ```
3. Restore schema and data:
   ```bash
   pg_restore --no-owner --no-acl --dbname="$DRILL_DIRECT_DATABASE_URL" latest.dump
   ```
4. Re-apply `apps/api/prisma/rls.sql` and run `apps/api/src/prisma/rls-spike.ts` to verify tenant isolation and data integrity.
