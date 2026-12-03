#!/usr/bin/env bash
# Runs ON YOUR MACHINE. Copies the project to the VPS, then installs/builds/restarts it there.
#   deploy/deploy.sh root@203.0.113.10 toxicindex.example.com
# The domain is optional (without it the site is served over plain HTTP on the server IP).
set -euo pipefail

TARGET="${1:?usage: deploy/deploy.sh user@host [domain]}"
DOMAIN="${2:-}"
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
