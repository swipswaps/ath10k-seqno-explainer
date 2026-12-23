#!/usr/bin/env bash
DB_FILE="${1:-./data/explainer.db}"
BACKUP_DIR="./data/backups"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "${BACKUP_DIR}"
if [ -f "${DB_FILE}" ]; then
  SQLITE_BIN="$(command -v sqlite3 || true)"
  if [ -n "${SQLITE_BIN}" ]; then
    "${SQLITE_BIN}" "${DB_FILE}" "PRAGMA wal_checkpoint(TRUNCATE);"
  fi
  cp -p "${DB_FILE}" "${BACKUP_DIR}/explainer.${TS}.db"
  printf '[INFO] Backup: %s/explainer.%s.db\n' "${BACKUP_DIR}" "${TS}"
else
  printf '[WARN] Missing DB: %s\n' "${DB_FILE}" >&2
fi
