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
