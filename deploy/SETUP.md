# Host setup runbook (Arch Linux, native pacman + systemd)

The app runs from this repo checkout (`/home/omar/Projects/free-work-app`).
Deploying a change:

```bash
git pull
(cd frontend && npm ci && npm run build)   # rebuilds web/ — needed for any frontend change
sudo systemctl restart workout-tracker     # only needed for server/ changes
```

## 1. Packages

```bash
sudo pacman -S --needed mariadb tailscale nodejs npm
```

## 1b. Frontend build

`web/` is build output (gitignored). Build it once before starting the service and
after every frontend change:

```bash
cd frontend && npm ci && npm run build
```

## 2. MariaDB

```bash
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
sudo systemctl enable --now mariadb
sudo mariadb-secure-installation   # set root pw, drop test db/anon users
```

Create the database and localhost-only user, then put the password in `server/.env`
(copy `server/.env.example`; `.env` is gitignored):

```sql
CREATE DATABASE workout CHARACTER SET utf8mb4;
CREATE USER 'workout'@'localhost' IDENTIFIED BY '<generated>';
GRANT ALL PRIVILEGES ON workout.* TO 'workout'@'localhost';
```

## 3. Schema

```bash
migrations/migrate.sh   # applies any *.sql not yet in schema_migrations
```

## 4. App service

```bash
cd server && uv sync   # first time; creates .venv from uv.lock
sudo cp deploy/workout-tracker.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now workout-tracker
curl http://127.0.0.1:8100/api/health   # {"ok":true,"db":true}
```

The server binds 127.0.0.1 only — nothing on the LAN can reach it; remote access
is exclusively through the tailnet.

## 5. Tailscale (HTTPS + remote access)

```bash
sudo systemctl enable --now tailscaled
sudo tailscale up                      # prints a browser auth link — Omar logs in
sudo tailscale serve --bg 8100         # HTTPS :443 → 127.0.0.1:8100, persists across reboots
tailscale status                       # note the machine name
```

Enable MagicDNS + HTTPS certificates in the Tailscale admin console if prompted.
App URL: `https://<machine>.<tailnet>.ts.net`. On the iPhone: install the Tailscale
app, log in to the same tailnet, open the URL in Safari, Share → Add to Home Screen.

## 6. Backups

```bash
sudo cp deploy/workout-db-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now workout-db-backup.timer
```

Daily gzip dump to `~/backups/workout-YYYY-MM-DD.sql.gz`, pruned after 30 days.
Restore: `zcat file.sql.gz | mariadb -u workout -p workout`. The in-app JSON export
still works as a second, manual backup path. Dumps live only on this laptop —
copying them off-machine is a known future improvement.

## 7. Laptop-as-server hardening

This is the #1 practical failure mode: the lid closes or the machine sleeps and the
"server" disappears.

```bash
# /etc/systemd/logind.conf.d/lid.conf
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore

# /etc/NetworkManager/conf.d/wifi-powersave.conf
[connection]
wifi.powersave = 2   # disabled — powersaved NICs cause sluggish first requests

sudo systemctl mask sleep.target suspend.target   # if committed to server duty
```

## Rolling-release notes

- After `pacman -Syu` bumps MariaDB a major version, run `sudo mariadb-upgrade`
  (pacman prints a notice — easy to miss). Smoke check: `curl :8100/api/health`.
- Python bumps don't matter: uv pins the interpreter and `--frozen` uses `uv.lock`.

## Pattern for future apps

New DB + new uv project + new systemd unit on a new port + one
`sudo tailscale serve --bg --set-path=/appname <port>` line (or a second machine).
