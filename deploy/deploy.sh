#!/usr/bin/env bash
# Deploy JobShare web on the server. Usage: deploy.sh <commit-sha>
set -euo pipefail

SHA="${1:?commit sha required}"
APP_DIR="${APP_DIR:-$HOME/JobShare_Project}"
STATE_DIR="${STATE_DIR:-$HOME/deploy/jobshare-web}"
BRANCH=test_feature
PM2_NAME=be
HEALTH_URL=http://127.0.0.1:3000/health

exec 9>"$STATE_DIR/deploy.lock"
flock -w 600 9

cd "$APP_DIR"
[[ -s backend/.env ]] || { echo "Missing backend/.env" >&2; exit 1; }
[[ -f "$STATE_DIR/dist-next/index.html" ]] || { echo "Missing uploaded frontend build" >&2; exit 1; }

PREV_SHA="$(git rev-parse HEAD)"
git fetch --prune origin "$BRANCH"
git merge-base --is-ancestor "$SHA" "origin/$BRANCH" || { echo "$SHA is not on $BRANCH" >&2; exit 1; }

install_backend() {
  (cd backend && PUPPETEER_SKIP_DOWNLOAD=1 CI=true pnpm install --prod --frozen-lockfile --ignore-scripts)
}

restart_backend() {
  if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
    pm2 restart "$PM2_NAME"
  else
    pm2 start src/index.js --name "$PM2_NAME" --cwd "$APP_DIR/backend"
  fi
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS -m 3 "$HEALTH_URL" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  return 1
}

rollback() {
  echo "Deploy failed, rolling back to $PREV_SHA" >&2
  git checkout -q -B "$BRANCH" "$PREV_SHA"
  install_backend || true
  if [[ -d "$STATE_DIR/dist-prev" ]]; then
    rm -rf frontend/dist
    mv "$STATE_DIR/dist-prev" frontend/dist
  fi
  restart_backend || true
  exit 1
}

rm -rf "$STATE_DIR/dist-prev"
git checkout -q -B "$BRANCH" "$SHA"
install_backend || rollback

if [[ -d frontend/dist ]]; then mv frontend/dist "$STATE_DIR/dist-prev"; fi
cp -a "$STATE_DIR/dist-next" frontend/dist || rollback
chmod -R a+rX frontend/dist

restart_backend || rollback
healthy || rollback
pm2 save
echo "Deployed $SHA"
