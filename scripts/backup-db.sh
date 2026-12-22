#!/usr/bin/env bash
set -euo pipefail

# Sauvegarde quotidienne PostgreSQL pour ActiDesk (rétention 14 jours)
# Exemple cron sur le VPS :
#   0 3 * * * /home/<user>/actidesk/scripts/backup-db.sh >> /var/log/actidesk-backup.log 2>&1

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_DIR/backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"
cd "$PROJECT_DIR"

if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

OUTPUT_FILE="$BACKUP_DIR/actidesk_${TIMESTAMP}.sql.gz"
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" | gzip > "$OUTPUT_FILE"

# Supprime les sauvegardes de plus de 14 jours
find "$BACKUP_DIR" -name "actidesk_*.sql.gz" -mtime +14 -delete

echo "[$(date -Iseconds)] Backup OK: $OUTPUT_FILE"
