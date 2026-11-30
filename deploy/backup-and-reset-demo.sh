#!/usr/bin/env bash
# Sauvegarde PostgreSQL + réinitialisation idempotente des données de démo sur /opt/iryx.
# Usage : bash /opt/iryx/backup-and-reset-demo.sh [--with-seed]
set -euo pipefail

DEPLOY_DIR="${DEPLOY_DIR:-/opt/iryx}"
COMPOSE_FILE="${COMPOSE_FILE:-${DEPLOY_DIR}/docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-${DEPLOY_DIR}/.env}"
BACKUP_DIR="${BACKUP_DIR:-${DEPLOY_DIR}/backups}"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"

if [ ! -f "${COMPOSE_FILE}" ] || [ ! -f "${ENV_FILE}" ]; then
  echo "ERREUR : ${COMPOSE_FILE} ou ${ENV_FILE} introuvable." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
BACKUP_FILE="${BACKUP_DIR}/iryx-pg-${TIMESTAMP}.sql.gz"
TMP_BACKUP_FILE="${BACKUP_FILE}.tmp"

cleanup_tmp() {
  rm -f "${TMP_BACKUP_FILE}"
}
trap cleanup_tmp EXIT

echo "Sauvegarde PostgreSQL vers ${BACKUP_FILE}..."
# Lit POSTGRES_USER / POSTGRES_DB directement depuis l'environnement du conteneur postgres
# pour éviter de sourcer .env dans Bash (sensible aux espaces et crochets JSON).
docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T postgres \
  sh -eu -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' | gzip -c > "${TMP_BACKUP_FILE}"

mv "${TMP_BACKUP_FILE}" "${BACKUP_FILE}"
trap - EXIT
echo "Sauvegarde terminée ($(du -h "${BACKUP_FILE}" | cut -f1))."

if [ "${1:-}" = "--with-seed" ]; then
  echo "Exécution idempotente du script seed_data..."
  docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}" exec -T iryx-api \
    python -m iryx.scripts.seed_data
fi
