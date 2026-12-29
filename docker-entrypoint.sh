#!/bin/sh
set -eu

echo "[aurpact] Menerapkan migrasi database yang tertunda..."
./scripts/migrate-deploy.sh

if [ "${RUN_PRODUCTION_SEED:-false}" = "true" ]; then
  echo "[aurpact] Menjalankan seed produksi (workspace + owner dari env)..."
  ./node_modules/.bin/tsx prisma/seed-production.ts
fi

exec ./node_modules/.bin/next start -p "${PORT:-3000}"
