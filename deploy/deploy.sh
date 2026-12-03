#!/usr/bin/env bash
# Runs ON YOUR MACHINE. Copies the project to the VPS, then installs/builds/restarts it there.
#   deploy/deploy.sh <server-ip>                 -> root@<server-ip>, domain toxicindex-lol.com
#   deploy/deploy.sh <server-ip> other-domain.com
#   deploy/deploy.sh <server-ip> :80              -> no domain, plain HTTP on the IP
set -euo pipefail

HOST="${1:?usage: deploy/deploy.sh <server-ip> [domain]}"
DOMAIN="${2:-toxicindex-lol.com}"
# Connect as root unless a user is given explicitly (user@host).
[[ "$HOST" == *@* ]] && TARGET="$HOST" || TARGET="root@$HOST"
APP_DIR=/opt/toxicindex

cd "$(dirname "$0")/.."

# Minimal images sometimes lack rsync on the server side.
ssh "$TARGET" "command -v rsync >/dev/null || (apt-get update && apt-get install -y rsync)"

# Never sent: dependencies, build output, the local database and local secrets.
# Excluded paths are also protected from --delete on the server.
rsync -az --delete \
  --exclude node_modules \
  --exclude dist \
  --exclude .git \
  --exclude .npm \
  --exclude server/data \
  --exclude server/.env \
  ./ "$TARGET:$APP_DIR/"

ssh "$TARGET" "bash $APP_DIR/deploy/remote-install.sh $DOMAIN"
