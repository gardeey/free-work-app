#!/usr/bin/env bash
# One-shot, idempotent host setup for the workout tracker. Run as root:
#   sudo bash deploy/host-setup.sh
# Covers every step in SETUP.md except `tailscale up` / `tailscale serve`
# (those need Omar's browser auth — the script prints them at the end).
set -euo pipefail
REPO=/home/omar/Projects/free-work-app
ENV_FILE=$REPO/server/.env

echo "==> packages"
pacman -S --needed --noconfirm mariadb tailscale

echo "==> mariadb init"
if [ ! -d /var/lib/mysql/mysql ]; then
  mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
fi
systemctl enable --now mariadb

echo "==> mariadb hardening (drop test db + anonymous users)"
mariadb -e "DROP DATABASE IF EXISTS test;
            DELETE FROM mysql.global_priv WHERE User='';
            FLUSH PRIVILEGES;"

echo "==> app db + user + .env"
if [ ! -f "$ENV_FILE" ]; then
  PW=$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)
  cat > "$ENV_FILE" <<EOF
DB_HOST=127.0.0.1
DB_NAME=workout
DB_USER=workout
DB_PASSWORD=$PW
EOF
  chown omar:omar "$ENV_FILE"; chmod 600 "$ENV_FILE"
fi
source "$ENV_FILE"
mariadb -e "CREATE DATABASE IF NOT EXISTS workout CHARACTER SET utf8mb4;
            CREATE USER IF NOT EXISTS 'workout'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
            ALTER USER 'workout'@'localhost' IDENTIFIED BY '$DB_PASSWORD';
            GRANT ALL PRIVILEGES ON workout.* TO 'workout'@'localhost';
            FLUSH PRIVILEGES;"

echo "==> migrations"
sudo -u omar "$REPO/migrations/migrate.sh"

echo "==> python deps"
sudo -u omar bash -c "cd $REPO/server && /home/omar/.local/bin/uv sync --frozen"

echo "==> systemd units"
cp "$REPO"/deploy/workout-tracker.service /etc/systemd/system/
cp "$REPO"/deploy/workout-db-backup.service /etc/systemd/system/
cp "$REPO"/deploy/workout-db-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now workout-tracker workout-db-backup.timer

echo "==> laptop-as-server hardening"
mkdir -p /etc/systemd/logind.conf.d
cat > /etc/systemd/logind.conf.d/lid.conf <<EOF
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
EOF
systemctl kill -s HUP systemd-logind || true
if [ -d /etc/NetworkManager ]; then
  mkdir -p /etc/NetworkManager/conf.d
  cat > /etc/NetworkManager/conf.d/wifi-powersave.conf <<EOF
[connection]
wifi.powersave = 2
EOF
  nmcli general reload 2>/dev/null || true
fi

echo "==> tailscale daemon"
systemctl enable --now tailscaled

echo
echo "Done. App health:"
sleep 2
curl -fsS http://127.0.0.1:8100/api/health || echo "(service still starting — check: systemctl status workout-tracker)"
echo
echo "Remaining manual steps (need your browser/phone):"
echo "  1. sudo tailscale up            # log in via the printed link"
echo "  2. sudo tailscale serve --bg 8100"
echo "  3. tailscale status             # note machine name; app at https://<machine>.<tailnet>.ts.net"
