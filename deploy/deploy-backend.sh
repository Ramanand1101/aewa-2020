#!/usr/bin/env bash
# Deploys the AEWA backend on the VPS from GitHub `main`.
#
# Run it FROM YOUR MAC (it executes on the server over your SSH key):
#   ssh 72.61.225.218 'bash -s' < deploy/deploy-backend.sh
#
# What it does, stopping at the first problem:
#   1. finds the pm2 process running this backend (package "nsct-backend")
#   2. refuses if the server copy has local edits or isn't on branch main
#   3. backs up .env and records the current commit (for rollback)
#   4. git pull (fast-forward only), npm ci (incl. prisma generate)
#   5. adds NODE_ENV=production / API_PUBLIC_URL to .env only if missing
#   6. restarts the process and checks /health + the new officials route
# Nothing touches the database. Rollback commands are printed at the end.
set -euo pipefail

# Everything lives in main() and runs only after bash has read the whole
# file — when it's piped over ssh (`bash -s < file`), a command that reads
# stdin (npm, pm2) can't swallow the rest of the script.
main() {

  API_PUBLIC_URL_DEFAULT="https://api.aewa2020.org.in"
  STAMP="$(date +%Y%m%d-%H%M%S)"
  say() { printf '\n==> %s\n' "$*"; }
  die() { printf '\n!!! %s\n' "$*" >&2; exit 1; }

  command -v pm2 >/dev/null || die "pm2 not found on this server — deploy manually (see docs/aewa-deployment-checklist.md)."

  say "Finding the AEWA backend process"
  MATCHES="$(pm2 jlist | python3 -c '
  import json, os, sys
  for p in json.load(sys.stdin):
      cwd = p["pm2_env"].get("pm_cwd") or ""
      try:
          name = json.load(open(os.path.join(cwd, "package.json"))).get("name")
      except Exception:
          name = None
      if name == "nsct-backend":
          print(p["name"] + "\t" + cwd + "\t" + str(p["pm2_env"].get("exec_mode")) + "\t" + str(p["pm2_env"].get("instances")))
  ')"
  [ -n "$MATCHES" ] || die "No pm2 process runs the nsct-backend package. Current pm2 list:
  $(pm2 ls)"
  [ "$(printf '%s\n' "$MATCHES" | wc -l)" -eq 1 ] || die "More than one pm2 process runs nsct-backend — deploy manually:
  $MATCHES"
  IFS=$'\t' read -r APP DIR MODE INSTANCES <<<"$MATCHES"
  echo "process: $APP"
  echo "folder:  $DIR"
  echo "mode:    $MODE (instances: $INSTANCES)"
  [ "$MODE" != "cluster_mode" ] || echo "WARNING: cluster mode — rate limits are per process; a single fork process is recommended."

  cd "$DIR"
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "$DIR is not a git checkout — deploy manually."
  REPO_ROOT="$(git rev-parse --show-toplevel)"

  say "Checking the server copy is clean and on main"
  BRANCH="$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)"
  [ "$BRANCH" = "main" ] || die "Server checkout is on '$BRANCH', not main — stopping so nothing is overwritten."
  if [ -n "$(git -C "$REPO_ROOT" status --porcelain --untracked-files=no)" ]; then
    git -C "$REPO_ROOT" status --short --untracked-files=no
    die "Server has local edits to tracked files (above) — stopping so they aren't lost."
  fi
  OLD_COMMIT="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
  echo "current commit: $OLD_COMMIT"

  say "Backing up .env"
  [ -f .env ] || die "No .env in $DIR — stopping."
  cp -p .env "$HOME/aewa-env-backup-$STAMP"
  echo "backup: $HOME/aewa-env-backup-$STAMP"

  say "Pulling main from GitHub"
  git -C "$REPO_ROOT" fetch origin main
  git -C "$REPO_ROOT" merge --ff-only origin/main || die "Can't fast-forward to origin/main — stopping (nothing changed)."
  NEW_COMMIT="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
  echo "now at: $NEW_COMMIT"
  echo "$STAMP $APP $OLD_COMMIT -> $NEW_COMMIT" >> "$HOME/aewa-deploys.log"

  say "Installing dependencies (npm ci — includes the prisma CLI that postinstall needs)"
  npm ci

  say "Checking .env"
  add_if_missing() {
    if grep -qE "^$1=" .env; then
      echo "$1 already set — left as is"
    else
      printf '\n%s=%s\n' "$1" "$2" >> .env
      echo "$1 added"
    fi
  }
  add_if_missing NODE_ENV production
  add_if_missing API_PUBLIC_URL "$API_PUBLIC_URL_DEFAULT"
  grep -qE '^BANK_SMS_WEBHOOK_SECRET=.+' .env && echo "BANK_SMS_WEBHOOK_SECRET is set" || echo "NOTE: BANK_SMS_WEBHOOK_SECRET is not set — renewals will wait for admin approval."
  echo "CORS_ORIGINS (make sure every real frontend domain is listed):"
  grep -E '^CORS_ORIGINS=' .env || echo "  (not set — only the Vercel production URL will be allowed)"

  say "Restarting $APP"
  pm2 restart "$APP" --update-env
  PORT="$(grep -E '^PORT=' .env | tail -1 | cut -d= -f2- | tr -d '[:space:]"' || true)"
  PORT="${PORT:-5000}"

  say "Checking the API"
  ok=""
  for _ in $(seq 1 20); do
    if curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then ok=1; break; fi
    sleep 2
  done
  ROLLBACK="  cd $DIR && git -C $REPO_ROOT checkout $OLD_COMMIT && npm ci && cp -p $HOME/aewa-env-backup-$STAMP .env && pm2 restart $APP --update-env"
  if [ -z "$ok" ]; then
    pm2 logs "$APP" --lines 40 --nostream || true
    die "API did not come back on port $PORT. To roll back:
  $ROLLBACK"
  fi
  echo "/health: ok"
  ROUTE="$(curl -s -X PATCH "http://127.0.0.1:$PORT/api/officials/reorder/location")"
  echo "officials reorder route: $ROUTE"
  case "$ROUTE" in
    *"Route not found"*) die "New route still missing — the restart may not have picked up the new code. To roll back:
  $ROLLBACK" ;;
  esac
  pm2 logs "$APP" --lines 15 --nostream || true

  say "Done: $OLD_COMMIT -> $NEW_COMMIT"
  echo "Everyone will need to log in again once (sessions now carry a password fingerprint)."
  echo "If anything misbehaves, roll back with:"
  echo "$ROLLBACK"
}

main "$@" </dev/null
