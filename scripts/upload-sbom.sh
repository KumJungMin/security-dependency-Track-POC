#!/usr/bin/env bash
# Jenkins stages 5–6: upload SBOM → wait for BOM processing → wait for analysis → report.
#
# Usage: ./scripts/upload-sbom.sh --bom <file> --project-name <n> --project-version <v> \
#          [--tags a,b] [--latest] [--out <evidence.json>] [--markdown <report.md>] \
#          [--fail-on CRITICAL|HIGH|MEDIUM|LOW] [--allow-inconclusive]
#
# Exit codes: 0 ok | 2 config | 3 DT unreachable | 4 auth/permission | 5 BOM rejected
#             6 processing failed/timeout | 7 data sources not ready (inconclusive) | 8 gate failed
source "$(dirname "$0")/lib/common.sh"

require_cmd node
load_env
require_env DTRACK_API_URL DTRACK_API_KEY
dt_cli upload "$@"
