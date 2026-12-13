#!/bin/sh
set -e

MIGRATE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"
if [ -n "$MIGRATE_URL" ]; then
  echo "[api] Applying pending Prisma migrations..."
  DATABASE_URL="$MIGRATE_URL" ./apps/api/node_modules/.bin/prisma migrate deploy --schema=apps/api/prisma/schema.prisma
else
  echo "[api] WARNING: DATABASE_URL is not set; skipping automatic migrations."
fi

if [ ! -f "apps/api/dist/main.js" ]; then
  echo "[api] ERROR: Compiled entrypoint apps/api/dist/main.js not found." >&2
  exit 1
fi

echo "[api] Starting NestJS API..."
exec node apps/api/dist/main.js
