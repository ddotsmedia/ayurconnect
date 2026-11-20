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

      # SSH key is set up by the GitHub Actions workflow (setup ssh deploy key step)
      # Do NOT re-create it here - that overwrites the correctly-formatted key

      # Deploy using Docker Compose - NEVER use pm2 (server hosts 20+ live sites)
      ssh -i ~/.ssh/deploy_key -o "StrictHostKeyChecking=no" "$VPS" \
        "set -e; cd '$DEPLOY_DIR'; git pull origin main; docker compose up -d --remove-orphans; docker compose ps; echo 'Deployment completed!'"

        echo "Deployment completed!"
