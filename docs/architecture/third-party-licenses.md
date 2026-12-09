# Third-Party Dependency & License Register (§23)

| Package / Asset | Category | License | Purpose | Exit Path |
| :--- | :--- | :--- | :--- | :--- |
| Next.js / React | Frontend Framework | MIT | `apps/web` & `apps/admin` | Standard React / SSR |
| NestJS | Backend Framework | MIT | `apps/api` modular monolith | Standard Express/Fastify |
| Tailwind CSS | Styling | MIT | Utility CSS mapped to `packages/ui` tokens | Standard CSS vars |
| Radix UI / React Aria | UI Primitives | MIT / Apache-2.0 | Accessible headless UI components | Native HTML / WAI-ARIA |
| Bricolage Grotesque | Font (Display) | SIL OFL 1.1 | Self-hosted display typography | System/OFL fallback |
| Instrument Sans | Font (UI/Body) | SIL OFL 1.1 | Self-hosted UI typography | System/OFL fallback |
| JetBrains Mono | Font (Code/Data) | SIL OFL 1.1 | Self-hosted monospace readouts | System monospace |
| Zod | Validation | MIT | Shared schemas & OpenAPI DTOs | JSON Schema |
| `pg-boss` | Queue | MIT | PostgreSQL-backed async job queue | BullMQ + Redis |
| `argon2` | Security | MIT | `Argon2id` password hashing | Node `crypto.scrypt` |
| Paddle SDK | Billing | MIT / Commercial | MoR subscription & webhook handling | `PaymentProvider` adapter |
| Resend SDK | Email | MIT / Commercial | Transactional email delivery | `EmailProvider` adapter |
