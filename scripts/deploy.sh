#!/bin/bash
set -e

# Load environment variables from .env if present
if [ -f .env ]; then
  export $(cat .env | grep -v '#' | xargs)
  fi

  VPS="${DEPLOY_VPS}"
  DEPLOY_DIR="${DEPLOY_DIR}"

  if [ -z "$VPS" ] || [ -z "$DEPLOY_DIR" ]; then
    echo "Error: DEPLOY_VPS and DEPLOY_DIR environment variables must be set"
      exit 1
      fi

      echo "Starting deployment to $VPS..."

      # SSH key (~/.ssh/id_ed25519) and ~/.ssh/config are set up by the
      # "setup ssh deploy key" step in the GitHub Actions workflow.
      # Do NOT touch SSH keys here.

      # Deploy using Docker Compose - NEVER use pm2 (server hosts 20+ live sites)
      ssh "$VPS" "set -e; cd '$DEPLOY_DIR'; git pull origin main; docker compose up -d --remove-orphans; docker compose ps; echo 'Deployment completed!'"

      echo "Deployment completed!"
