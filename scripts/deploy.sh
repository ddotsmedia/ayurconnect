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

if [ -z "$VPS" ] || [ -z "$DEPLOY_DIR" ]; then
  echo "Error: DEPLOY_VPS and DEPLOY_DIR environment variables must be set"
  exit 1
fi

echo "Starting deployment to $VPS..."

# Build remotely on VPS
REMOTE_SCRIPT=$(cat <<'EOF'
set -e

# Navigate to deployment directory
cd /opt/ayurconnect

# Install dependencies
echo "Installing dependencies..."
pnpm install

# Generate Prisma client
echo "Generating Prisma client..."
pnpm --filter @ayurconnect/db exec prisma generate

# Run database migrations
echo "Running database migrations..."
pnpm --filter @ayurconnect/db exec prisma migrate deploy

# Build applications
echo "Building applications..."
pnpm --filter @ayurconnect/web build
pnpm --filter @ayurconnect/api build

# Restart PM2 processes
echo "Restarting PM2 processes..."
pm2 restart all

echo "Deployment completed successfully!"
EOF
)

# Execute on VPS with DATABASE_URL environment variable
ssh -o "StrictHostKeyChecking=no" "$VPS_USER@$VPS" "DATABASE_URL=$DATABASE_URL bash -s" <<< "$REMOTE_SCRIPT"

echo "Deployment completed!"
