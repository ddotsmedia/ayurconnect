#!/bin/bash
set -e

VPS="${DEPLOY_VPS}"
DEPLOY_DIR="${DEPLOY_DIR}"

if [ -z "$VPS" ] || [ -z "$DEPLOY_DIR" ]; then
  echo "Error: DEPLOY_VPS and DEPLOY_DIR environment variables must be set"
  exit 1
fi

RUN_SEED="false"
[ "${1:-}" = "--seed" ] && RUN_SEED="true"

echo "Starting deployment to $VPS..."

ssh "$VPS" "
set -e
cd '$DEPLOY_DIR'

echo '==> 1/6 git pull'
git pull origin main

echo '==> 2/6 pnpm install'
pnpm install --frozen-lockfile

echo '==> 3/6 build (api + web)'
pnpm build

echo '==> 4/6 prisma migrate deploy'
# Non-interactive SSH shells do not auto-load .env files, and prisma.config.ts
# skips dotenv loading, so DATABASE_URL must be loaded explicitly.
# Try env files first, then fall back to extracting from ecosystem.config.js.
_db_url_found=false
for _env_file in '$DEPLOY_DIR/.env.local' '$DEPLOY_DIR/.env.production' '$DEPLOY_DIR/.env' '$DEPLOY_DIR/packages/db/.env'; do
  if [ -f "$_env_file" ]; then
    set -a && . "$_env_file" && set +a
    echo "  sourced $_env_file"
    _db_url_found=true
    break
  fi
done

# Fallback: extract DATABASE_URL from ecosystem.config.js (where PM2 stores env)
if [ "$_db_url_found" = false ] && [ -f '$DEPLOY_DIR/ecosystem.config.js' ]; then
  _extracted=$(node -e "
    try {
      const c = require('$DEPLOY_DIR/ecosystem.config.js');
      const apps = c.apps || [];
      const app = apps.find(a => a.name === 'ayurconnect-api') || apps[0];
      const url = (app && (
        (app.env_production && app.env_production.DATABASE_URL) ||
        (app.env && app.env.DATABASE_URL)
      )) || '';
      process.stdout.write(url);
    } catch(e) { process.stdout.write(''); }
  " 2>/dev/null || true)
  if [ -n "$_extracted" ]; then
    export DATABASE_URL="$_extracted"
    echo '  extracted DATABASE_URL from ecosystem.config.js'
    _db_url_found=true
  fi
fi

if [ "$_db_url_found" = false ]; then
  echo '  ERROR: DATABASE_URL not found in any .env file or ecosystem.config.js'
  echo '  Checked: .env.local, .env.production, .env, packages/db/.env, ecosystem.config.js'
  echo '  Please ensure DATABASE_URL is set in one of these files on the VPS.'
  exit 1
fi

pnpm --filter @ayurconnect/db db:deploy

if [ '$RUN_SEED' = 'true' ]; then
  echo '==> db:seed'
  pnpm --filter @ayurconnect/db db:seed
fi

echo '==> 5/6 docker compose up (infrastructure)'
docker compose up -d --remove-orphans

echo '==> 6/6 pm2 reload ayurconnect only (not all processes)'
pm2 startOrReload ecosystem.config.js --update-env

echo '==> status check'
docker compose ps
pm2 show ayurconnect-api || true
pm2 show ayurconnect-web || true

echo 'Deployment completed!'
"

echo "Deployment completed!"
