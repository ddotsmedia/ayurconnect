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

echo '==> 1/8 git pull'
git pull origin main

# Everything after the pull lives in scripts/remote-deploy.sh:
# typecheck -> backup -> build -> migrate -> reload -> health check, with rollback on failure.
bash scripts/remote-deploy.sh '$RUN_SEED'
"

echo "Deployment completed!"
