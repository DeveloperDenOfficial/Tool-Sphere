# ADR-0001: Monorepo Structure & Node 24 LTS Pinning

- **Status:** Accepted (Phase 0)
- **Date:** 2026-12-09

## Context
Tool Sphere requires clean separation between `web`, `admin`, `api`, and `worker` while sharing `packages/ui`, `packages/tools`, `packages/contracts`, `packages/validation`, and `packages/types`. Local audit showed Node `v26.13.1` (non-LTS) and no local Docker daemon.

## Decision
1. Use **pnpm workspaces** + **Turborepo** in a single monorepo.
2. Pin **Node 24 LTS** (`>=24.0.0 <25.0.0`) in `.nvmrc`, root `package.json` `engines`, CI workflows, and production Dockerfiles to guarantee ABI stability for native addons (`argon2`).
3. Use a dedicated **Neon PostgreSQL development branch** for local/dev parity and real PgBouncer connection-pooling validation, alongside `docker-compose.yml` for containerized parity.

## Consequences
- Consistent runtime between local dev, CI, and Render containers.
- Zero local Postgres setup friction while validating real Neon pooling behavior from day one.
