#!/usr/bin/env bash
# Sauvegarde PostgreSQL + réinitialisation idempotente des données de démo sur /opt/iryx.
# Usage : bash /opt/iryx/backup-and-reset-demo.sh [--with-seed]
set -euo pipefail

DEPLOY_DIR="/opt/iryx"
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.prod.yml"
ENV_FILE="${DEPLOY_DIR}/.env"
BACKUP_DIR="${DEPLOY_DIR}/backups"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"

if [ ! -f "${COMPOSE_FILE}" ] || [ ! -f "${ENV_FILE}" ]; then
  echo "ERREUR : ${COMPOSE_FILE} ou ${ENV_FILE} introuvable." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
. "${ENV_FILE}"
set +a

mkdir -p "${BACKUP_DIR}"
BACKUP_FILE="${BACKUP_DIR}/iryx-pg-${TIMESTAMP}.sql.gz"

echo "Sauvegarde PostgreSQL vers ${BACKUP_FILE}..."
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T postgres \
  pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" | gzip -c > "${BACKUP_FILE}"
echo "Sauvegarde terminée ($(du -h "${BACKUP_FILE}" | cut -f1))."

if [ "${1:-}" = "--with-seed" ]; then
  echo "Exécution idempotente du script seed_data..."
  docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T iryx-api \
    python -m iryx.scripts.seed_data
fi
