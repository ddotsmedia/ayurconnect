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

      if [ -z "$SSH_PRIVATE_KEY" ]; then
        echo "Error: SSH_PRIVATE_KEY environment variable must be set"
          exit 1
          fi

          echo "Starting deployment to $VPS..."

          # Re-write SSH key using printf %b which converts literal \n escape sequences
          # to actual newlines. This fixes keys stored with \n instead of real newlines.
          printf '%b\n' "$SSH_PRIVATE_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519

          # Deploy using Docker Compose - NEVER use pm2 (server hosts 20+ live sites)
          ssh "$VPS" "set -e; cd '$DEPLOY_DIR'; git pull origin main; docker compose up -d --remove-orphans; docker compose ps; echo 'Deployment completed!'"

          echo "Deployment completed!"
