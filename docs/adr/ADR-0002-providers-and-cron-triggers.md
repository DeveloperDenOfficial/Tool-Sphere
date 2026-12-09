# ADR-0002: Phase 1 Providers & Free-Tier Cron Strategy

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-09

## Context
Several Phase 1 external integrations and free-tier operational constraints were deferred for Phase 0 resolution: payment processing, transactional email, and scheduled maintenance while Render's free web instance sleeps on inactivity.

## Decision
1. **Payments (`PaymentProvider`):** Integrate **Paddle (Merchant of Record)** for Phase 1 to handle global VAT/GST/sales-tax compliance and invoicing out of the box, behind a strict provider-independent interface.
2. **Transactional Email (`EmailProvider`):** Integrate **Resend** behind an abstract `EmailProvider` interface for verification, security alerts, and notifications.
3. **Scheduled Maintenance:** Deploy a **Cloudflare Worker Cron Trigger** calling `POST /api/v1/internal/cron/*` on `api`, authenticated via a constant-time verified `CRON_SECRET` header and strict request validation.

## Consequences
- Global tax compliance overhead is eliminated at launch.
- Guest file expiry and cleanup jobs run reliably even when Render free-tier web compute sleeps.
- Both Paddle and Resend remain cleanly swappable without touching domain/business logic.
