#!/usr/bin/env bash
# Runs ON THE SERVER, as root (called by deploy.sh). Idempotent: first install and updates.
#   bash /opt/toxicindex/deploy/remote-install.sh [domain]
set -euo pipefail

DOMAIN="${1:-:80}"
APP_DIR=/opt/toxicindex
APP_USER=toxicindex
cd "$APP_DIR"

# --- Caddy is the reverse proxy: another web server on ports 80/443 would block it -------------
for other in nginx apache2; do
  if systemctl is-active --quiet "$other" 2>/dev/null; then
    echo "!! $other is running and holds ports 80/443, which Caddy needs."
    echo "   Stop it first:  systemctl disable --now $other   (then run the deploy again)"
    exit 1
  fi
done

# --- Swap on small machines (1 GB RAM): npm ci + the Vite build can exceed it ------------------
# Some providers (e.g. Linode) already add a small swap (~512 MB): top it up when it is under 1 GB.
if [ "$(awk '/MemTotal/ {print $2}' /proc/meminfo)" -lt 1500000 ] \
  && [ "$(awk '/SwapTotal/ {print $2}' /proc/meminfo)" -lt 1000000 ] \
  && [ ! -f /swapfile ]; then
  echo "==> Low RAM and little swap: adding a 2 GB swap file"
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# --- System packages (only installed when missing) ---------------------------------------
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  echo "==> Installing Node.js 22"
  apt-get update
  apt-get install -y curl ca-certificates
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

if ! command -v caddy >/dev/null; then
  echo "==> Installing Caddy"
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

# --- App user, data and secrets -----------------------------------------------------------
id -u "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$APP_USER"
mkdir -p server/data
if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo "!! Created $APP_DIR/server/.env from the example: put your RIOT_API_KEY in it."
fi
chown -R "$APP_USER:$APP_USER" "$APP_DIR"
chmod 600 server/.env

# --- Build ---------------------------------------------------------------------------------
echo "==> Installing dependencies and building"
runuser -u "$APP_USER" -- env HOME="$APP_DIR" npm ci --no-audit --no-fund
runuser -u "$APP_USER" -- env HOME="$APP_DIR" npm run build

# --- Services ------------------------------------------------------------------------------
install -m 644 deploy/toxicindex.service /etc/systemd/system/toxicindex.service
systemctl daemon-reload
systemctl enable toxicindex >/dev/null
systemctl restart toxicindex

# No www block for the bare IP (":80") or free subdomains (sslip.io, duckdns.org), which have no www record.
case "$DOMAIN" in
  :* | *.sslip.io | *.duckdns.org) CADDY_FILTER='/^# www redirects/,/^}/d' ;;
  *) CADDY_FILTER='' ;;
esac
sed -e "$CADDY_FILTER" -e "s|toxicindex.example.com|$DOMAIN|g" deploy/Caddyfile > /etc/caddy/Caddyfile
systemctl reload caddy || systemctl restart caddy

# Check the value actually used (last RIOT_API_KEY line), not comments or older lines.
KEY="$(grep -E '^RIOT_API_KEY=' server/.env | tail -1 | cut -d= -f2- | tr -d '"'"'"' \r')"
if [ -z "$KEY" ] || [[ "$KEY" == *xxxx* ]]; then
  echo "!! RIOT_API_KEY is missing or still the placeholder in $APP_DIR/server/.env"
  echo "   Edit it, then: systemctl restart toxicindex"
fi
echo "==> Done. Logs: journalctl -u toxicindex -f"
