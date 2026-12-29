#!/usr/bin/env bash
# Restore backup PostgreSQL Aurpact. Menimpa data berjalan!
# Pemakaian:
#   CONFIRM_RESTORE=yes ./scripts/restore-db.sh backups/aurpact-20261227T020000Z.dump
#   COMPOSE_FILE=docker-compose.prod.yml CONFIRM_RESTORE=yes ./scripts/restore-db.sh <file.dump>
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
DB_SERVICE="${DB_SERVICE:-db}"
DUMP_FILE="${1:-}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [[ -z "$DUMP_FILE" || ! -f "$DUMP_FILE" ]]; then
  echo "Pemakaian: CONFIRM_RESTORE=yes $0 <file.dump>" >&2
  exit 1
fi
if [[ "${CONFIRM_RESTORE:-}" != "yes" ]]; then
  echo "Set CONFIRM_RESTORE=yes untuk menimpa database dengan $DUMP_FILE." >&2
  exit 1
fi

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source <(grep -E '^(POSTGRES_USER|POSTGRES_DB|POSTGRES_PASSWORD)=' "$ROOT_DIR/.env" || true)
  set +a
fi
POSTGRES_USER="${POSTGRES_USER:-aurpact}"
POSTGRES_DB="${POSTGRES_DB:-aurpact}"

# Backup pengaman sebelum menimpa.
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}" \
  COMPOSE_FILE="$COMPOSE_FILE" "$ROOT_DIR/scripts/backup-db.sh"

if [[ -n "${RESTORE_DATABASE_URL:-}" ]]; then
  command -v pg_restore >/dev/null || { echo "pg_restore tidak ditemukan." >&2; exit 1; }
  pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction \
    --dbname "$RESTORE_DATABASE_URL" "$DUMP_FILE"
else
  COMPOSE=(docker compose -f "$ROOT_DIR/$COMPOSE_FILE")
  if [[ -n "${COMPOSE_ENV_FILE:-}" ]]; then
    COMPOSE+=(--env-file "$COMPOSE_ENV_FILE")
  fi
  # Hentikan app sementara agar tidak ada koneksi yang menulis saat restore.
  "${COMPOSE[@]}" stop app >/dev/null 2>&1 || true
  "${COMPOSE[@]}" exec -T "$DB_SERVICE" \
    pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction \
    -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$DUMP_FILE"
  "${COMPOSE[@]}" start app >/dev/null 2>&1 || true
fi

find "$BACKUP_DIR" -maxdepth 1 -name 'aurpact-*.dump' -type f -mtime "+$RETENTION_DAYS" -delete 2>/dev/null || true
echo "Restore selesai dari $DUMP_FILE."
