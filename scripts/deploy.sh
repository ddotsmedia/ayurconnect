#!/bin/bash
set -e

# Load environment variables
if [ -f .env ]; then
  export $(cat .env | grep -v '#' | xargs)
fi

# VPS details
VPS="${DEPLOY_VPS}"
VPS_USER="${DEPLOY_USER:-root}"
DEPLOY_DIR="${DEPLOY_DIR}"
DATABASE_URL="${DATABASE_URL}"
SSH_PRIVATE_KEY="${SSH_PRIVATE_KEY}"

if [ -z "$VPS" ] || [ -z "$DEPLOY_DIR" ]; then
  echo "Error: DEPLOY_VPS and DEPLOY_DIR environment variables must be set"
  exit 1
fi

if [ -z "$SSH_PRIVATE_KEY" ]; then
  echo "Error: SSH_PRIVATE_KEY environment variable must be set"
  exit 1
fi

echo "Starting deployment to $VPS..."

# Setup SSH key
mkdir -p ~/.ssh
echo "$SSH_PRIVATE_KEY" > ~/.ssh/deploy_key
chmod 600 ~/.ssh/deploy_key

# Add VPS to known_hosts to avoid host key verification prompts
ssh-keyscan -H "$VPS" >> ~/.ssh/known_hosts 2>/dev/null || true

# Build remotely on VPS
REMOTE_SCRIPT=$(cat <<EOF
set -e

cd /opt/ayurconnect

echo "Installing dependencies..."
pnpm install

echo "Generating Prisma client..."
DATABASE_URL="$DATABASE_URL" pnpm --filter @ayurconnect/db exec prisma generate

echo "Running database migrations..."
DATABASE_URL="$DATABASE_URL" pnpm --filter @ayurconnect/db exec prisma migrate deploy

echo "Building applications..."
pnpm --filter @ayurconnect/web build
pnpm --filter @ayurconnect/api build

echo "Restarting PM2 processes..."
pm2 restart all

echo "Deployment completed successfully!"
EOF
)

export DATABASE_URL
ssh -i ~/.ssh/deploy_key -o "StrictHostKeyChecking=no" "$VPS_USER@$VPS" "bash -s" <<< "$REMOTE_SCRIPT"

# Cleanup SSH key
rm -f ~/.ssh/deploy_key

echo "Deployment completed!"
