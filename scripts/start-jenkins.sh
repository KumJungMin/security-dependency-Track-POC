#!/usr/bin/env bash
# Starts the local PoC Jenkins (http://localhost:9090) next to the running Dependency-Track stack.
# Usage: ./scripts/start-jenkins.sh            # build image (cached) + start + wait
#        ./scripts/start-jenkins.sh --stop     # stop, keep jenkins-home volume
#        ./scripts/start-jenkins.sh --purge    # stop and delete jenkins-home (asks)
source "$(dirname "$0")/lib/common.sh"

require_cmd docker curl
load_env
jenkins_compose() { docker compose --project-directory "${REPO_ROOT}" -f "${REPO_ROOT}/jenkins/local/compose.yaml" "$@"; }

case "${1:-}" in
  --stop)  jenkins_compose down; ok "Jenkins stopped (volume kept)."; exit 0 ;;
  --purge)
    read -r -p "Type 'purge' to delete the Jenkins home volume: " answer
    [[ "${answer}" == "purge" ]] || die "Aborted." "${EXIT_CONFIG}"
    jenkins_compose down --volumes; ok "Jenkins stopped and volume removed."; exit 0 ;;
esac

require_env DTRACK_TEAM_API_KEY JENKINS_ADMIN_PASSWORD
docker network inspect dependency-track-poc_default >/dev/null 2>&1 \
  || die "Dependency-Track network not found. Run ./scripts/start.sh first." "${EXIT_SERVICE_UNAVAILABLE}"

log "Building and starting Jenkins (first build downloads the image and plugins)…"
jenkins_compose up -d --build

log "Waiting for Jenkins at http://localhost:9090/login …"
deadline=$(( $(date +%s) + 600 ))
until curl -fsS --max-time 5 -o /dev/null http://localhost:9090/login; do
  (( $(date +%s) < deadline )) || die "Jenkins not ready after 600s. Inspect: docker compose -f jenkins/local/compose.yaml logs jenkins" "${EXIT_SERVICE_UNAVAILABLE}"
  sleep 5
done
ok "Jenkins ready: http://localhost:9090  (user: admin, password: JENKINS_ADMIN_PASSWORD in .env)"
