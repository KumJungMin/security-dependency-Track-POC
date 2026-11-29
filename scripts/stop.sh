#!/usr/bin/env bash
# Stops the Dependency-Track stack. Data volumes are KEPT by default.
# Usage: ./scripts/stop.sh             # stop containers, keep data
#        ./scripts/stop.sh --purge     # also delete volumes (asks for confirmation)
source "$(dirname "$0")/lib/common.sh"

require_cmd docker
load_env

if [[ "${1:-}" == "--purge" ]]; then
  warn "This deletes ALL Dependency-Track data (projects, mirrored vulns, API keys)."
  read -r -p "Type 'purge' to continue: " answer
  [[ "${answer}" == "purge" ]] || die "Aborted." "${EXIT_CONFIG}"
  compose down --volumes
  ok "Stopped and volumes removed."
else
  compose down
  ok "Stopped. Volumes kept (apiserver-data, postgres-data)."
fi
