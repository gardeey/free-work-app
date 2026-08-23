#!/usr/bin/env bash
# Apply any migrations/*.sql not yet recorded in schema_migrations.
# Reads DB credentials from server/.env.
set -euo pipefail
cd "$(dirname "$0")"

set -a; source ../server/.env; set +a
run() { mariadb -h "${DB_HOST:-127.0.0.1}" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" "$@"; }

run -e "CREATE TABLE IF NOT EXISTS schema_migrations (
  filename VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);"

for f in $(ls -1 [0-9]*.sql | sort); do
  if [ -z "$(run -N -B -e "SELECT 1 FROM schema_migrations WHERE filename='$f'")" ]; then
    echo "applying $f"
    run < "$f"
    run -e "INSERT INTO schema_migrations (filename) VALUES ('$f')"
  fi
done
echo "migrations up to date"
