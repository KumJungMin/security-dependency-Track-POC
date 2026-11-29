#!/usr/bin/env bash
# Fetch the current findings of a project (no upload), with patched-version info from DT.
#
# Usage: ./scripts/fetch-findings.sh --project-name <n> --project-version <v> \
#          [--out <report.json>] [--markdown <report.md>] [--fail-on <SEVERITY>] [--allow-inconclusive]
#        ./scripts/fetch-findings.sh --datasources     # only show mirror status of data sources
source "$(dirname "$0")/lib/common.sh"

require_cmd node
load_env
require_env DTRACK_API_URL DTRACK_API_KEY

if [[ "${1:-}" == "--datasources" ]]; then
  shift
  dt_cli datasources "$@"
else
  dt_cli findings "$@"
fi
