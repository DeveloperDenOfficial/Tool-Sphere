# Tool Sphere — System Architecture & ERD (Phase 0)

## 1. System Topology

```mermaid
flowchart TB
    CF["Cloudflare DNS / CDN / WAF / Turnstile"]
    WEB["apps/web (Next.js App Router)<br/>toolsphere.app / www.toolsphere.app"]
    ADMIN["apps/admin (Next.js App Router)<br/>admin.toolsphere.app"]
    API["apps/api (NestJS Modular Monolith)<br/>api.toolsphere.app/api/v1"]
    CRON["Cloudflare Worker Cron Trigger<br/>(Authenticated CRON_SECRET)"]
    NEON[("Neon PostgreSQL<br/>PgBouncer + pg_trgm + pg-boss + RLS")]
    R2[("Cloudflare R2<br/>S3-Compatible Object Store")]
    PADDLE["Paddle (Merchant of Record)"]
    RESEND["Resend (Transactional Email)"]

    CF --> WEB
    CF --> ADMIN
    CF --> API
    CRON -->|"POST /api/v1/internal/cron/*"| API
    WEB -->|"Server/Client API"| API
    ADMIN -->|"Mandatory MFA + Strict CSP"| API
    API --> NEON
    API --> R2
    API --> PADDLE
    API --> RESEND
```

## 2. Core Database ERD

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ OAUTH_ACCOUNTS : links
    USERS ||--o{ TOTP_CREDENTIALS : secures
    USERS ||--o{ RECOVERY_CODES : owns
    USERS ||--o{ WORKSPACES : owns
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : contains
    WORKSPACES ||--o{ SUBSCRIPTIONS : holds
    PLANS ||--o{ SUBSCRIPTIONS : defines
    WORKSPACES ||--o{ CREDIT_ACCOUNTS : owns
    CREDIT_ACCOUNTS ||--o{ CREDIT_LEDGER_ENTRIES : records
    WORKSPACES ||--o{ TOOL_EXECUTIONS : logs
    WORKSPACES ||--o{ SAVED_ITEMS : stores
    WORKSPACES ||--o{ STORED_FILES : owns
    TOOLS ||--o{ TOOL_CATEGORIES : belongs_to
    CATEGORIES ||--o{ TOOL_CATEGORIES : groups
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : defines
```

## 3. Launch Success Criteria (Proposed Baseline Targets)

| Metric | 30-Day Post-Launch | 90-Day Post-Launch |
| :--- | :--- | :--- |
| Organic Search Sessions / mo | 2,500 | 15,000 |
| Tool Completions / Session | >= 1.6 | >= 2.0 |
| Visitor -> Free Registration Rate | >= 2.5% | >= 4.0% |
| Free -> Pro Conversion Rate | >= 1.5% | >= 3.0% |
| API Error Rate (5xx) | < 0.5% | < 0.1% |
| Cached Public Page p95 Latency | <= 200 ms | <= 150 ms |
| Core Web Vitals Pass Rate | >= 90% | >= 95% |
