#!/bin/bash
# Runs ON the VPS (called by scripts/deploy.sh after `git pull`).
# Safe deploy: typecheck first, back up the live build, roll back on any failure.
# Touches ONLY ayurconnect-api / ayurconnect-web.
set -Eeuo pipefail

RUN_SEED="${1:-false}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# DATABASE_URL: the server's own apps/api/.env (host Postgres) is the source of truth.
# deploy.sh exports the CI secret, which pointed PM2 and prisma at a different
# database after every deploy. Prefer .env; keep the exported value only if .env has none.
ENV_DB="$(grep -m1 '^DATABASE_URL=' apps/api/.env 2>/dev/null | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//" || true)"
if [ -n "$ENV_DB" ]; then export DATABASE_URL="$ENV_DB"; fi

# Guard: the live site has exactly one database (host Postgres 5432/ayurconnect). Refuse
# to deploy against anything else, such as the old docker copy on 5435. Never prints the URL.
LIVE_DB_RE='^postgres(ql)?://[^@]+@(localhost|127\.0\.0\.1):5432/ayurconnect(\?.*)?$'
if ! [[ "${DATABASE_URL:-}" =~ $LIVE_DB_RE ]]; then
  echo 'ERROR: DATABASE_URL in apps/api/.env is not localhost:5432/ayurconnect — deploy stopped, nothing changed.'
  exit 1
fi
PG_URL="${DATABASE_URL%%\?*}"   # psql/pg_dump reject Prisma's ?schema= suffix
doctor_count() { psql "$PG_URL" -XAtc 'select count(*) from "Doctor"'; }

WEB_NEXT=apps/web/.next
WEB_PREV=apps/web/.next.prev
API_DIST=apps/api/dist
API_PREV=apps/api/dist.prev
WEB_URL=http://127.0.0.1:3100
HEALTH_ROUTES="/ /doctors /conditions/pcos /qa"

command -v rsync >/dev/null || { echo 'ERROR: rsync not installed on VPS'; exit 1; }

rollback() {
  trap - ERR
  echo '!! deploy failed — restoring previous build'
  # --exclude cache keeps the existing .next/cache in place
  [ -f "$WEB_PREV/BUILD_ID" ] && rsync -a --delete --exclude cache "$WEB_PREV/" "$WEB_NEXT/"
  [ -d "$API_PREV" ] && rsync -a --delete "$API_PREV/" "$API_DIST/"
  pm2 restart ayurconnect-api ayurconnect-web --update-env || true
  echo '!! ROLLED BACK to previous build'
  exit 1
}

echo '==> 2/8 pnpm install'
pnpm install --frozen-lockfile

echo '==> 3/8 typecheck (before the live build is touched)'
pnpm --filter @ayurconnect/db exec prisma generate
pnpm --filter api exec tsc --noEmit
# Drop stale generated route types (e.g. a removed page) before typechecking; next build regenerates them.
rm -rf "$WEB_NEXT/types"
pnpm --filter @ayurconnect/web exec tsc --noEmit --incremental false

echo '==> database backup (before anything on the live site changes)'
BACKUP_DIR="$HOME/backups/ayurconnect"
mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
BACKUP="$BACKUP_DIR/ayurconnect_db_predeploy_$(date +%Y%m%d_%H%M%S).dump"
(umask 077; pg_dump "$PG_URL" -n public -Fc -f "$BACKUP")
pg_restore -l "$BACKUP" >/dev/null
DOCTORS_BEFORE="$(doctor_count)"
echo "  backup OK: $BACKUP (doctors: $DOCTORS_BEFORE)"

echo '==> 4/8 back up current build'
# Only back up a COMPLETE build (BUILD_ID present) so a broken one never overwrites a good backup.
[ -f "$WEB_NEXT/BUILD_ID" ] && rsync -a --delete --exclude cache "$WEB_NEXT/" "$WEB_PREV/"
[ -d "$API_DIST" ] && rsync -a --delete "$API_DIST/" "$API_PREV/"

trap rollback ERR

echo '==> 5/8 build (api + web)'
pnpm build
test -f "$WEB_NEXT/BUILD_ID"
test -f "$WEB_NEXT/required-server-files.json"

echo '==> 6/8 prisma migrate deploy'
for _env_file in "$ROOT/.env.local" "$ROOT/.env.production" "$ROOT/.env" "$ROOT/packages/db/.env"; do
  if [ -f "$_env_file" ]; then
    set -a && . "$_env_file" && set +a
    echo "  sourced $_env_file"
    break
  fi
done
# A root .env file must not silently switch databases: apps/api/.env always wins.
export DATABASE_URL="$ENV_DB"
if [ -z "${DATABASE_URL:-}" ]; then
  echo '  ERROR: DATABASE_URL not set. Add DATABASE_URL to GitHub Actions secrets.'
  false
fi
pnpm --filter @ayurconnect/db db:deploy
DOCTORS_AFTER="$(doctor_count)"
echo "  doctors before: $DOCTORS_BEFORE, after: $DOCTORS_AFTER"
if [ "$DOCTORS_AFTER" -lt "$DOCTORS_BEFORE" ]; then
  echo "  ERROR: doctor records decreased during migration. Backup: $BACKUP"
  false
fi

if [ "$RUN_SEED" = 'true' ]; then
  echo '==> db:seed'
  pnpm --filter @ayurconnect/db db:seed
fi

echo '==> 7/8 docker compose up (infrastructure) + pm2 reload ayurconnect only'
# Not `postgres`: that service is an old second copy of the database. The app uses the
# host Postgres. (Its existing container and volume are left exactly as they are.)
docker compose up -d redis meilisearch minio
pm2 startOrReload ecosystem.config.js --update-env

echo '==> 8/8 health check'
healthy=0
for _try in $(seq 1 60); do
  healthy=1
  for _route in $HEALTH_ROUTES; do
    if ! curl -fsS -o /dev/null --max-time 15 "$WEB_URL$_route"; then healthy=0; break; fi
  done
  [ "$healthy" = 1 ] && break
  sleep 5
done
if [ "$healthy" != 1 ]; then
  echo "  health check failed on $WEB_URL"
  false
fi

trap - ERR
docker compose ps
pm2 show ayurconnect-api || true
pm2 show ayurconnect-web || true
echo 'Deployment completed!'
