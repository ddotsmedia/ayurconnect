#!/bin/bash
set -e

# Load environment variables
if [ -f .env ]; then
  export $(cat .env | grep -v '#' | xargs)
  fi

  VPS="${DEPLOY_VPS}"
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

          mkdir -p ~/.ssh
          echo "$SSH_PRIVATE_KEY" > ~/.ssh/deploy_key
          chmod 600 ~/.ssh/deploy_key
          ssh-keyscan -H "$VPS" >> ~/.ssh/known_hosts 2>/dev/null || true

          # Deploy using Docker Compose - NEVER use pm2 (server hosts 20+ live sites)
          ssh -i ~/.ssh/deploy_key -o "StrictHostKeyChecking=no" "$VPS" \
            "set -e; cd '$DEPLOY_DIR'; git pull origin main; docker compose up -d --remove-orphans; docker compose ps; echo 'Deployment completed!'"

            rm -f ~/.ssh/deploy_key
            echo "Deployment completed!"
