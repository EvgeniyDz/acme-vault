#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
ENV_FILE="deploy/production.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi

docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml config --quiet
docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml up -d --build --remove-orphans
docker compose --env-file "$ENV_FILE" -f docker-compose.prod.yml ps
