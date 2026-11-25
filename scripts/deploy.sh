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
# Inject DATABASE_URL from GitHub Actions secrets into the remote SSH session.
# The outer \$DATABASE_URL is substituted by the local GHA runner shell,
# embedding the actual secret value into the SSH command string sent to VPS.
export DATABASE_URL='$DATABASE_URL'
cd '$DEPLOY_DIR'

echo '==> 1/6 git pull'
git pull origin main

echo '==> 2/6 pnpm install'
pnpm install --frozen-lockfile

echo '==> 3/6 build (api + web)'
pnpm build

echo '==> 4/6 prisma migrate deploy'
# Also try sourcing local .env files if present on VPS.
for _env_file in '$DEPLOY_DIR/.env.local' '$DEPLOY_DIR/.env.production' '$DEPLOY_DIR/.env' '$DEPLOY_DIR/packages/db/.env'; do
  if [ -f \"\$_env_file\" ]; then
    set -a && . \"\$_env_file\" && set +a
    echo \"  sourced \$_env_file\"
    break
  fi
done

if [ -z \"\$DATABASE_URL\" ]; then
  echo '  ERROR: DATABASE_URL not set. Add DATABASE_URL to GitHub Actions secrets.'
  exit 1
fi

pnpm --filter @ayurconnect/db db:deploy

if [ '$RUN_SEED' = 'true' ]; then
  echo '==> db:seed'
  pnpm --filter @ayurconnect/db db:seed
fi

echo '==> 5/6 docker compose up (infrastructure)'
docker compose up -d --remove-orphans

echo '==> 6/6 pm2 reload ayurconnect only'
pm2 startOrReload ecosystem.config.js --update-env

echo '==> status check'
docker compose ps
pm2 show ayurconnect-api || true
pm2 show ayurconnect-web || true

echo 'Deployment completed!'
"

echo "Deployment completed!"
