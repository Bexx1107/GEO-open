#!/usr/bin/env bash
set -euo pipefail

# Ensure PATH includes common bin directories
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

ENV_FILE="/opt/open-geo/.env"
if [[ -f "$ENV_FILE" ]]; then
  # Safely extract CRON_SECRET from .env
  CRON_SECRET=$(grep -E '^CRON_SECRET=' "$ENV_FILE" | cut -d '=' -f2- | tr -d '"' | tr -d "'")
else
  echo "[$(date -Iseconds)] ERROR: $ENV_FILE not found" >&2
  exit 1
fi

if [[ -z "${CRON_SECRET:-}" ]]; then
  echo "[$(date -Iseconds)] ERROR: CRON_SECRET is not set in $ENV_FILE" >&2
  exit 1
fi

LOG_FILE="/var/log/geoo-cron.log"
echo "[$(date -Iseconds)] Starting geoo.si monitoring cron..." >> "$LOG_FILE"

# Query the local Caddy loopback with 5-minute timeout (max=1 processes 1 due site per run)
HTTP_RESPONSE=$(curl -fsS -m 300 \
  -H "Authorization: Bearer ${CRON_SECRET}" \
  -k --resolve geoo.si:443:127.0.0.1 \
  "https://geoo.si/api/cron/monitor?max=1" 2>&1) || {
    EXIT_CODE=$?
    echo "[$(date -Iseconds)] ERROR: cron failed with exit code $EXIT_CODE: $HTTP_RESPONSE" >> "$LOG_FILE"
    exit $EXIT_CODE
}

echo "[$(date -Iseconds)] Monitoring completed: $HTTP_RESPONSE" >> "$LOG_FILE"
