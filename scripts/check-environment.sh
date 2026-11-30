#!/usr/bin/env bash
# Verifies local prerequisites. Prints every problem, then exits non-zero if any.
source "$(dirname "$0")/lib/common.sh"

problems=0
fail() { printf '\033[0;31m[MISS]\033[0m %s\n' "$*" >&2; problems=$((problems + 1)); }

version_ge() { # version_ge 22.18.0 22.18.0 → true
  [[ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" == "$2" ]]
}

check_tool() { # check_tool <cmd> <min-version> <version-command…>
  local cmd="$1" min="$2"; shift 2
  if ! command -v "${cmd}" >/dev/null 2>&1; then fail "${cmd} not installed (need >= ${min})"; return; fi
  local v; v="$("$@" 2>&1 | grep -Eo '[0-9]+(\.[0-9]+)+' | head -n1)"
  if version_ge "${v}" "${min}"; then ok "${cmd} ${v} (>= ${min})"; else fail "${cmd} ${v} is older than ${min}"; fi
}

stage "Tools"
check_tool node 22.18.0 node --version       # native TS type stripping, cyclonedx-npm 7 needs >= 20.18
check_tool npm 10.0.0 npm --version
check_tool java 11 java -version             # Java 11+ for sample app; Maven itself comes from ./mvnw
check_tool docker 24.0.0 docker --version
check_tool curl 7.0.0 curl --version
check_tool jq 1.6 jq --version
docker compose version >/dev/null 2>&1 && ok "docker compose $(docker compose version --short)" || fail "docker compose v2 plugin missing"
command -v mvn >/dev/null 2>&1 && ok "mvn found (not required: samples use ./mvnw)" || ok "mvn not installed — OK, samples/java-app/mvnw downloads Maven 3.9.16"

stage "Docker daemon"
if docker info >/dev/null 2>&1; then
  mem_bytes="$(docker info --format '{{.MemTotal}}')"
  mem_gb=$(( mem_bytes / 1024 / 1024 / 1024 ))
  if (( mem_gb >= 6 )); then ok "Docker memory ${mem_gb} GiB"; else fail "Docker memory ${mem_gb} GiB < 6 GiB (apiserver 2g + postgres). Raise it in Docker Desktop > Settings > Resources."; fi
else
  fail "Docker daemon not running (start Docker Desktop)"
fi

stage "Configuration"
load_env
if [[ -f "${REPO_ROOT}/.env" ]]; then ok ".env present"; else fail ".env missing → cp .env.example .env"; fi
[[ -n "${DTRACK_DB_PASSWORD:-}" ]] && ok "DTRACK_DB_PASSWORD set" || fail "DTRACK_DB_PASSWORD empty"
if [[ -n "${DTRACK_API_KEY:-}" ]]; then ok "DTRACK_API_KEY set"; else warn "DTRACK_API_KEY empty — required for upload (DT UI: Administration → Access Management)"; fi

stage "Network (outbound HTTPS needed by mirrors and build tools)"
for url in https://storage.googleapis.com https://api.github.com https://registry.npmjs.org https://repo1.maven.org/maven2/ https://ghcr.io/v2/; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "${url}" || true)"
  if [[ "${code}" =~ ^[234] ]]; then ok "${url} → HTTP ${code}"; else fail "${url} unreachable (HTTP ${code:-none})"; fi
done

stage "Dependency-Track service"
if curl -fsS --max-time 5 "${DTRACK_API_URL:-http://localhost:8080}/api/version" >/dev/null 2>&1; then
  ok "API server reachable at ${DTRACK_API_URL:-http://localhost:8080}"
else
  warn "API server not reachable (run ./scripts/start.sh)"
fi

echo >&2
(( problems == 0 )) && ok "Environment OK" || die "${problems} problem(s) found" "${EXIT_CONFIG}"
