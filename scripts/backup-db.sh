#!/bin/bash
set -euo pipefail

LOCAL_DIR="/var/backups/geoo"
REMOTE_DIR="/mnt/storagebox/backups/geoo"
LOG_FILE="/var/log/geoo-backup.log"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="geoo_${TIMESTAMP}.sql.gz"

mkdir -p "$LOCAL_DIR"

echo "[$(date -Iseconds)] Starting geoo PostgreSQL backup..."

# Dump from Docker PostgreSQL container directly
docker exec geoo-postgres pg_dump -U geoo geoo | gzip -9 > "${LOCAL_DIR}/${BACKUP_FILE}"

SIZE=$(stat -c%s "${LOCAL_DIR}/${BACKUP_FILE}" 2>/dev/null || echo 0)
echo "[$(date -Iseconds)] Dump completed: ${BACKUP_FILE} (${SIZE} bytes)"

# Copy to Hetzner StorageBox if available
if [ -d "/mnt/storagebox" ]; then
    mkdir -p "$REMOTE_DIR"
    cp "${LOCAL_DIR}/${BACKUP_FILE}" "${REMOTE_DIR}/${BACKUP_FILE}"
    echo "[$(date -Iseconds)] Synced to StorageBox: ${REMOTE_DIR}/${BACKUP_FILE}"
    
    # Prune StorageBox backups older than 14 entries
    ls -t "$REMOTE_DIR"/geoo_*.sql.gz 2>/dev/null | tail -n +15 | while read f; do
        rm -f "$f"
        echo "[$(date -Iseconds)] Pruned old StorageBox backup: $f"
    done
fi

# Prune local backups older than 14 entries
ls -t "$LOCAL_DIR"/geoo_*.sql.gz 2>/dev/null | tail -n +15 | while read f; do
    rm -f "$f"
    echo "[$(date -Iseconds)] Pruned old local backup: $f"
done

REMAINING=$(ls "$LOCAL_DIR"/geoo_*.sql.gz 2>/dev/null | wc -l)
echo "[$(date -Iseconds)] Backup routine finished successfully. Total local snapshots: ${REMAINING}"

# Record backup execution to PostgreSQL audit_log for admin visibility
docker exec geoo-postgres psql -U geoo -d geoo -c "INSERT INTO audit_log (actor_id, action, target, meta) VALUES ('system_cron', 'system.backup', '${BACKUP_FILE}', jsonb_build_object('size_bytes', ${SIZE}, 'storagebox_synced', true, 'total_snapshots', ${REMAINING}));" >/dev/null 2>&1 || true

