# Deploying on a VPS

Tested target: a fresh **Debian 12 / Ubuntu 24.04** VPS (x86 or ARM), 1 vCPU / 1 GB RAM is plenty.

```
Internet ──443──> Caddy (HTTPS, auto certificates) ──> 127.0.0.1:3001 Node (API + built client + collector)
                                                                    └── server/data/toxicindex.db (SQLite)
```

## 1. Before you start

- SSH access as root (or a sudo user, then use `sudo` in the commands below) with your SSH key.
- Optional but recommended: a domain with an **A record pointing to the VPS IP** (needed for HTTPS).
- `rsync` and `ssh` on your machine.

## 2. First deploy

From the project root, on your machine:

```bash
deploy/deploy.sh <VPS_IP>          # connects as root, domain toxicindex-lol.com
deploy/deploy.sh <VPS_IP> :80      # no domain: plain HTTP on the IP
```

The server clones the GitHub repository (branch `main`) into `/opt/toxicindex`, installs Node 22 and Caddy if
missing, creates a `toxicindex` system user, builds everything and starts the `toxicindex` service.

**What is deployed is what is pushed on GitHub**, not your local files: the script refuses to run if you have
local commits that are not pushed, and warns about uncommitted changes.

Then set the Riot key on the server (first deploy only):

```bash
ssh root@<VPS_IP>
nano /opt/toxicindex/server/.env        # RIOT_API_KEY=RGAPI-...
systemctl restart toxicindex
```

The backfill (48h of games for every tier) starts automatically; follow it on the site or in the logs.

## 3. Updates

Push, then run the same command:

```bash
git push origin main
deploy/deploy.sh <VPS_IP>
```

The server does `git fetch` + `git reset --hard origin/main`, so it always matches GitHub exactly (local edits made
directly on the server are discarded). The database (`server/data`) and `server/.env` are ignored by git and are
never touched. To deploy from a fork or a private repository, set `DEPLOY_REPO=<clone-url>`.

## 4. Everyday commands (on the server)

| What | Command |
|---|---|
| Live logs | `journalctl -u toxicindex -f` |
| Restart (e.g. after changing the key) | `systemctl restart toxicindex` |
| Status | `systemctl status toxicindex` |
| Caddy logs (HTTPS issues) | `journalctl -u caddy -f` |
| Backup the database | `sqlite3 /opt/toxicindex/server/data/toxicindex.db ".backup /root/toxicindex-$(date +%F).db"` |

## 5. Notes

- **API key**: a development key expires every 24h and the collector stops when it does. For a public site, get a
  production key approved by Riot.
- **Firewall** (optional): `apt install ufw && ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable`.
  Allow OpenSSH *before* enabling, or you will lock yourself out.
- The Node process only listens on `127.0.0.1`: it is reachable from outside through Caddy only.
