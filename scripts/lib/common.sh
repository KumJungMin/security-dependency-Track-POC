#!/usr/bin/env bash
# Shared helpers for all PoC scripts. Source it; do not execute it.
#
# Exit code contract (kept in sync with tools/src/shared/exit-codes.ts):
#   0 OK | 1 unexpected | 2 config/usage | 3 service unavailable | 4 auth/permission
#   5 upload/validation rejected | 6 processing failed or timed out
#   7 inconclusive (vuln data sources not ready) | 8 policy gate failed

set -Eeuo pipefail

readonly EXIT_CONFIG=2
readonly EXIT_SERVICE_UNAVAILABLE=3

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly REPO_ROOT
readonly ARTIFACTS_DIR="${REPO_ROOT}/artifacts"
readonly TOOLS_DIR="${REPO_ROOT}/tools"

log()  { printf '\033[0;36m[%s]\033[0m %s\n' "$(date +%H:%M:%S)" "$*" >&2; }
ok()   { printf '\033[0;32m[ OK ]\033[0m %s\n' "$*" >&2; }
warn() { printf '\033[0;33m[WARN]\033[0m %s\n' "$*" >&2; }
die()  { local code="${2:-1}"; printf '\033[0;31m[FAIL]\033[0m %s\n' "$1" >&2; exit "${code}"; }

stage() { printf '\n\033[1;35m==== %s ====\033[0m\n' "$*" >&2; }

# Load .env without overriding variables already exported by the caller
# (so Jenkins credentials / CI env always win over the local file).
load_env() {
  local env_file="${REPO_ROOT}/.env"
  [[ -f "${env_file}" ]] || return 0
  local line key value
  while IFS= read -r line || [[ -n "${line}" ]]; do
    [[ "${line}" =~ ^[[:space:]]*(#|$) ]] && continue
    key="${line%%=*}"
    value="${line#*=}"
    # `if` (not `[[ … ]] && …`): a false test must not become the loop's status under `set -e`.
    if [[ -z "${!key+x}" ]]; then export "${key}=${value}"; fi
  done < "${env_file}"
}

require_cmd() {
  local cmd
  for cmd in "$@"; do
    command -v "${cmd}" >/dev/null 2>&1 || die "Required command not found: ${cmd} (run ./scripts/check-environment.sh)" "${EXIT_CONFIG}"
  done
}

require_env() {
  local name
  for name in "$@"; do
    [[ -n "${!name:-}" ]] || die "Environment variable ${name} is not set. Copy .env.example to .env and fill it in (see README)." "${EXIT_CONFIG}"
  done
}

# Runs the TypeScript CLI (Node 22.18+ strips types natively; no build step).
dt_cli() {
  [[ -d "${TOOLS_DIR}/node_modules" ]] || (cd "${TOOLS_DIR}" && npm ci --ignore-scripts --no-audit --no-fund >&2)
  node "${TOOLS_DIR}/src/cli.ts" "$@"
}

compose() { docker compose --project-directory "${REPO_ROOT}" -f "${REPO_ROOT}/docker-compose.yml" "$@"; }
