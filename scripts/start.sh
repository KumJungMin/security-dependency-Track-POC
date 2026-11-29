#!/usr/bin/env bash
# Starts the Dependency-Track stack and waits until the API server answers.
# Usage: ./scripts/start.sh [--timeout SECONDS]
source "$(dirname "$0")/lib/common.sh"

timeout_s=600
[[ "${1:-}" == "--timeout" ]] && timeout_s="${2:?--timeout needs a value}"

require_cmd docker curl
docker info >/dev/null 2>&1 || die "Docker daemon is not running. Start Docker Desktop first." "${EXIT_SERVICE_UNAVAILABLE}"

load_env
[[ -f "${REPO_ROOT}/.env" ]] || die "Missing .env. Run: cp .env.example .env  (then set DTRACK_DB_PASSWORD)" "${EXIT_CONFIG}"
require_env DTRACK_DB_PASSWORD DTRACK_API_URL

log "Starting Dependency-Track (docker compose up -d)…"
compose up -d

log "Waiting for API server at ${DTRACK_API_URL}/api/version (timeout ${timeout_s}s)…"
deadline=$(( $(date +%s) + timeout_s ))
until version_json="$(curl -fsS --max-time 5 "${DTRACK_API_URL}/api/version" 2>/dev/null)"; do
  (( $(date +%s) < deadline )) || {
    compose ps >&2
    die "API server not ready after ${timeout_s}s. Inspect: docker compose logs apiserver" "${EXIT_SERVICE_UNAVAILABLE}"
  }
  sleep 5
done

ok "API server ready: ${version_json}"
ok "Frontend: ${DTRACK_FRONTEND_URL:-http://localhost:8081} (first login admin/admin → forced password change)"
