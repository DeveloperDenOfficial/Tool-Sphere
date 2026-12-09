# Phase 0 Technical Spikes — Findings & Recommendations

## Spike 1: Prisma + Transaction-Scoped PostgreSQL RLS on Neon PgBouncer

- **Status:** Harness ready; awaiting Neon Dev Branch `DATABASE_URL` to execute live connection-pool test.
- **Technical Analysis:**
  - Neon's pooled endpoint uses **PgBouncer in `transaction` mode**. Session-level `SET app.current_workspace_id = '...'` leaks or resets unpredictably across pooled connections.
  - **Clean Pattern (No Workarounds):** Wrap tenant-scoped Prisma operations in `prisma.$transaction(async (tx) => { await tx.$executeRaw\`SELECT set_config('app.current_workspace_id', \${workspaceId}, true)\`; ... })` via a Prisma Client Extension (`$extends`), using `is_local = true`.
  - **PostgreSQL RLS Policy:**
    ```sql
    ALTER TABLE saved_items ENABLE ROW LEVEL SECURITY;
    ALTER TABLE saved_items FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON saved_items
      USING (workspace_id = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid);
    ```
  - **Trade-off to Measure Live:** Every read inside `$extends` incurs a `BEGIN` + `set_config` + query + `COMMIT` round-trip. Once `DATABASE_URL` is provided, we will benchmark p95 overhead on Neon's pooler and confirm zero connection-state leakage across concurrent requests.

---

## Spike 2: Client-Side PDF & Image Memory / File Size Limits

- **Objective:** Prevent mobile/desktop browser tab OOM crashes while keeping 30/32 launch tools 100% client-side.
- **Memory Expansion Math:**
  - **Images (Canvas / WebCodecs):** A compressed `5 MB` JPEG at `6000x4000` (`24 MP`) decodes to `6000 * 4000 * 4 = 96 MB` of raw RGBA `ImageData` per buffer; with source + destination + preview canvas, peak heap reaches `~300 MB`. Mobile Safari/Chrome tabs often terminate around `500 MB–1 GB` total tab memory.
  - **PDF (`pdf-lib` / WASM):** Parsing and re-serializing a PDF holds `2x–3x` the file size in `Uint8Array` + JS object graphs.
- **Recommended Launch Caps (Pending Owner Sign-Off):**
  - **PDF Tools (Merge/Split/Compress/Rotate/Images-to-PDF):**
    - Guest / Free: `25 MB` per file (`50 MB` total batch on desktop; `25 MB` total on mobile viewport/touch devices).
    - Pro: `100 MB` per file on desktop (`50 MB` on mobile).
  - **Image Tools (Compress/Resize/Convert/Crop/EXIF Strip):**
    - Guest / Free: `15 MB` per file, max `25 MP` (`5000x5000`) decoded pixel guard.
    - Pro: `50 MB` per file, max `64 MP` decoded pixel guard.
  - **Pre-Flight Guard:** Check `file.size` *and* decoded `naturalWidth * naturalHeight` before allocating output canvases, displaying a clear inline limit message (§11.4).

---

## Spike 3: `pg-boss` In-Process Lifecycle on Render

- **Objective:** Validate `pg-boss` running inside `apps/api` without data loss or hung shutdowns.
- **Validated Architecture:**
  - **Lifecycle Hooks:** Start `PgBoss` in NestJS `OnModuleInit`; register `OnApplicationShutdown` to call `await boss.stop({ graceful: true, timeout: 10000 })` so Render's `SIGTERM` (`30s` grace window) drains active jobs cleanly.
  - **Deduplication & Idempotency:** Use `singletonKey` (e.g., `email:verify:${userId}:${window}`) and `retryLimit: 5` with `retryBackoff: true`.
  - **Free-Tier Sleep Mitigation:** Because Render's free web service sleeps after 15m of inactivity, `pg-boss` cron schedules will not fire while asleep. Per ADR-0002, our **Cloudflare Worker Cron Trigger** calls `POST /api/v1/internal/cron/maintenance` (authenticated with `CRON_SECRET`) to wake `api` and trigger expired guest-file cleanup and ledger/webhook reconciliation.

---

## Spike 4: Auth Cookie & Subdomain Flow (`__Host-` vs Cross-Subdomain)

- **Critical Finding:**
  - A cookie prefixed with `__Host-` **forbids** the `Domain` attribute (`RFC 6265bis`). Therefore, `__Host-ts_session` set by `api.toolsphere.app` is **never sent** to `toolsphere.app` or `admin.toolsphere.app` during Next.js SSR.
- **Recommended Production Cookie Architecture:**
  1. **`apps/web` (`toolsphere.app` / `www.toolsphere.app`) & `apps/api` (`api.toolsphere.app`):**
     - Use `ts_session` with `Domain=.toolsphere.app; Path=/; HttpOnly; Secure; SameSite=Lax` (in local dev over HTTP: `SameSite=Lax`, `Secure` conditional on HTTPS).
     - `apps/web` Server Components can read `ts_session` and validate it against `api.toolsphere.app` (or `web` proxies `/api/v1/*` via Next.js rewrites / BFF if `__Host-` is preferred).
  2. **`apps/admin` (`admin.toolsphere.app`) Isolation:**
     - **Never** reuse `ts_session` for admin privileges. `admin.toolsphere.app` issues a **separate** host-locked `__Host-ts_admin_session` cookie (`Path=/; HttpOnly; Secure; SameSite=Strict`) via its own auth BFF route, enforcing mandatory TOTP MFA and preventing any XSS or cookie bleed from `www.toolsphere.app`.
  3. **Welcome Back UX (§4):**
     - Store a non-sensitive display-name-only cookie (`ts_wb_hint`, `HttpOnly=false` or `HttpOnly=true` read by SSR, `Max-Age=30d`) containing `{ displayName }`—zero tokens, emails, or IDs.
