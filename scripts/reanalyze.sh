#!/usr/bin/env bash
# Scenario C: re-run vulnerability analysis for an existing project WITHOUT a new build/BOM.
# (Added beyond the initial script list: a nightly Jenkins job can call this directly.)
#
# Usage: ./scripts/reanalyze.sh --project-name <n> --project-version <v> [--out <f>] [--markdown <f>]
# Requires API key permission VULNERABILITY_ANALYSIS (POST /api/v1/finding/project/{uuid}/analyze).
source "$(dirname "$0")/lib/common.sh"

require_cmd node
load_env
require_env DTRACK_API_URL DTRACK_API_KEY
dt_cli reanalyze "$@"
