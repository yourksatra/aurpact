#!/bin/sh
# Menerapkan migrasi Prisma dengan baseline aman untuk database lama yang
# belum memiliki tabel _prisma_migrations (sebelumnya dikelola via db push).
set -eu

PRISMA="./node_modules/.bin/prisma"

if output="$("$PRISMA" migrate deploy 2>&1)"; then
  printf '%s\n' "$output"
  exit 0
fi

case "$output" in
  *P3005*|*"database schema is not empty"*)
    echo "[aurpact] Database lama terdeteksi tanpa riwayat migrasi; menandai baseline 0_baseline sebagai sudah diterapkan." >&2
    "$PRISMA" migrate resolve --applied 0_baseline
    "$PRISMA" migrate deploy
    ;;
  *)
    printf '%s\n' "$output" >&2
    exit 1
    ;;
esac
