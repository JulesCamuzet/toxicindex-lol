#!/usr/bin/env bash
# Runs ON YOUR MACHINE. The server pulls the code from GitHub (branch main), then installs/builds/restarts.
#   deploy/deploy.sh <server-ip>                 -> root@<server-ip>, domain toxicindex-lol.com
#   deploy/deploy.sh <server-ip> other-domain.com
#   deploy/deploy.sh <server-ip> :80              -> no domain, plain HTTP on the IP
# What gets deployed is what is pushed on GitHub, not your local working copy.
set -euo pipefail

HOST="${1:?usage: deploy/deploy.sh <server-ip> [domain]}"
DOMAIN="${2:-toxicindex-lol.com}"
REPO_URL="${DEPLOY_REPO:-https://github.com/JulesCamuzet/toxicindex-lol.git}"
BRANCH=main
APP_DIR=/opt/toxicindex
# Connect as root unless a user is given explicitly (user@host).
[[ "$HOST" == *@* ]] && TARGET="$HOST" || TARGET="root@$HOST"

cd "$(dirname "$0")/.."

# --- Local checks: the server only sees what is on GitHub -------------------------------------
git fetch --quiet origin "$BRANCH"
if [ -n "$(git rev-list "origin/$BRANCH..HEAD" 2>/dev/null)" ]; then
  echo "!! You have local commits not pushed to GitHub. Run: git push origin $BRANCH" >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "== Note: uncommitted local changes will NOT be deployed."
fi
echo "==> Deploying $(git rev-parse --short "origin/$BRANCH") ($BRANCH) to $TARGET"

# One shared SSH connection for the whole run: you authenticate once instead of once per command.
SOCKET="$(mktemp -u /tmp/toxicindex-ssh-XXXXXX)"
SSH_OPTS=(-o ControlMaster=auto -o "ControlPath=$SOCKET" -o ControlPersist=120)
cleanup() { ssh "${SSH_OPTS[@]}" -O exit "$TARGET" 2>/dev/null || true; }
trap cleanup EXIT

# --- On the server: get the code from GitHub ----------------------------------------------------
# - First time: clone (or convert an existing non-git install, keeping its data and .env).
# - Afterwards: hard reset to origin/main, so the server always matches GitHub exactly.
# Ignored files (server/data, server/.env, node_modules) are never touched by git.
# safe.directory: the checkout belongs to the app user while git runs as root.
ssh "${SSH_OPTS[@]}" "$TARGET" bash -s -- "$APP_DIR" "$REPO_URL" "$BRANCH" <<'REMOTE'
set -euo pipefail
APP_DIR="$1"; REPO_URL="$2"; BRANCH="$3"
command -v git >/dev/null || (apt-get update && apt-get install -y git)
GIT=(git -c "safe.directory=$APP_DIR" -C "$APP_DIR")

if [ -d "$APP_DIR/.git" ]; then
  "${GIT[@]}" remote set-url origin "$REPO_URL"
elif [ -d "$APP_DIR" ]; then
  echo "==> Converting $APP_DIR to a git checkout (data and .env are kept)"
  "${GIT[@]}" init -q
  "${GIT[@]}" remote add origin "$REPO_URL"
else
  git clone -q --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi

"${GIT[@]}" fetch -q origin "$BRANCH"
"${GIT[@]}" checkout -q -f -B "$BRANCH" "origin/$BRANCH"
"${GIT[@]}" reset -q --hard "origin/$BRANCH"
echo "==> Server is at $("${GIT[@]}" log --oneline -1)"
REMOTE

ssh "${SSH_OPTS[@]}" "$TARGET" "bash $APP_DIR/deploy/remote-install.sh $DOMAIN"
