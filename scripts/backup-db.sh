#!/usr/bin/env bash
# Backup terkompresi PostgreSQL Aurpact.
# Pemakaian:
#   ./scripts/backup-db.sh
#   COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/var/backups/aurpact ./scripts/backup-db.sh
# Cron harian 02:30 WIB:
#   30 2 * * * cd /opt/aurpact && COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/var/backups/aurpact ./scripts/backup-db.sh >> /var/log/aurpact-backup.log 2>&1
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
DB_SERVICE="${DB_SERVICE:-db}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
KEEP_LAST="${KEEP_LAST:-0}"

if [[ -f "$ROOT_DIR/.env" ]]; then
  # Muat variabel non-rahasia yang dibutuhkan interpolasi compose (POSTGRES_USER/DB).
  set -a
  # shellcheck disable=SC1091
  source <(grep -E '^(POSTGRES_USER|POSTGRES_DB|POSTGRES_PASSWORD)=' "$ROOT_DIR/.env" || true)
  set +a
fi
POSTGRES_USER="${POSTGRES_USER:-aurpact}"
POSTGRES_DB="${POSTGRES_DB:-aurpact}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$BACKUP_DIR/aurpact-${STAMP}.dump"
TMP_FILE="${OUT_FILE}.part"

if [[ -n "${BACKUP_DATABASE_URL:-}" ]]; then
  command -v pg_dump >/dev/null || { echo "pg_dump tidak ditemukan untuk BACKUP_DATABASE_URL." >&2; exit 1; }
  pg_dump --format=custom --no-owner --no-privileges --file "$TMP_FILE" "$BACKUP_DATABASE_URL"
else
  COMPOSE=(docker compose -f "$ROOT_DIR/$COMPOSE_FILE")
  if [[ -n "${COMPOSE_ENV_FILE:-}" ]]; then
    COMPOSE+=(--env-file "$COMPOSE_ENV_FILE")
  fi
  "${COMPOSE[@]}" exec -T "$DB_SERVICE" \
    pg_dump --format=custom --no-owner --no-privileges \
    -U "$POSTGRES_USER" -d "$POSTGRES_DB" > "$TMP_FILE"
fi

if [[ ! -s "$TMP_FILE" ]] || ! head -c 5 "$TMP_FILE" | grep -q '^PGDMP'; then
  rm -f "$TMP_FILE"
  echo "Backup gagal: berkas dump kosong atau format tidak valid." >&2
  exit 1
fi

chmod 600 "$TMP_FILE"
mv "$TMP_FILE" "$OUT_FILE"
echo "Backup selesai: $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"

find "$BACKUP_DIR" -maxdepth 1 -name 'aurpact-*.dump' -type f -mtime "+$RETENTION_DAYS" -delete

if [[ "$KEEP_LAST" -gt 0 ]]; then
  mapfile -t ALL < <(ls -1t "$BACKUP_DIR"/aurpact-*.dump 2>/dev/null || true)
  if (( ${#ALL[@]} > KEEP_LAST )); then
    rm -f "${ALL[@]:KEEP_LAST}"
  fi
fi
