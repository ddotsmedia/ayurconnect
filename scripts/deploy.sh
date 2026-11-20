#!/bin/bash
set -e

# Load environment variables
if [ -f .env ]; then
  export $(cat .env | grep -v '#' | xargs)
  fi

  # VPS details — DEPLOY_VPS must be "user@host" format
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

          # Setup SSH key
          mkdir -p ~/.ssh
          echo "$SSH_PRIVATE_KEY" > ~/.ssh/deploy_key
          chmod 600 ~/.ssh/deploy_key

          # Add VPS to known_hosts
          ssh-keyscan -H "$VPS" >> ~/.ssh/known_hosts 2>/dev/null || true

          # Deploy remotely — Docker Compose only, NEVER pm2 (server hosts 20+ live sites)
          REMOTE_SCRIPT=$(cat <<'ENDSSH'
          set -euo pipefail

          cd "${DEPLOY_DIR}"

          echo "--- Pulling latest code..."
          git pull origin main

          echo "--- Starting containers with Docker Compose..."
          # --remove-orphans cleans up containers for removed services
          docker compose up -d --remove-orphans

          echo "--- Container status:"
          docker compose ps

          echo "--- Deployment completed successfully!"
          ENDSSH
          )

          export DEPLOY_DIR
          ssh -i ~/.ssh/deploy_key \
            -o "StrictHostKeyChecking=no" \
              "$VPS" \
                "DEPLOY_DIR='$DEPLOY_DIR' bash -s" <<< "$REMOTE_SCRIPT"

                # Cleanup SSH key
                rm -f ~/.ssh/deploy_key

                echo "Deployment completed!"
