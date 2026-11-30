#!/usr/bin/env bash
# End-to-end PoC = what a Jenkins pipeline would do, for both sample apps:
#
#   Scenario A  recorded vulnerable SBOM (artifacts/sbom/before) → validate → upload as <app>@1.0.0
#               (the vulnerable sample sources were removed from the repo; only their SBOM is kept)
#   Scenario B  patched build     → SBOM → validate → upload  as <app>@1.0.1 (isLatest)
#   Re-upload   both SBOMs to ONE version (<app>-reupload@main) to compare the two versioning approaches
#   Scenario C  re-analysis of <app>@1.0.0 without a new build/BOM
#   Compare     A vs B findings (resolved / remaining / introduced)
#
# Usage: ./scripts/run-poc.sh [--only javascript|java] [--skip-generate] [--allow-inconclusive]
# Evidence: artifacts/sbom/**, artifacts/reports/** (JSON = raw API data, MD = human summary)
source "$(dirname "$0")/lib/common.sh"

only=""; skip_generate=false; inconclusive_flag=()
while (($#)); do
  case "$1" in
    --only) only="${2:?--only needs javascript|java}"; shift 2 ;;
    --skip-generate) skip_generate=true; shift ;;
    --allow-inconclusive) inconclusive_flag=(--allow-inconclusive); shift ;;
    *) die "Unknown option $1" "${EXIT_CONFIG}" ;;
  esac
done

require_cmd node npm java curl jq
load_env
require_env DTRACK_API_URL DTRACK_API_KEY

reports="${ARTIFACTS_DIR}/reports"
mkdir -p "${reports}"

stage "Preflight: Dependency-Track + vulnerability data sources"
curl -fsS --max-time 5 "${DTRACK_API_URL}/api/version" >/dev/null \
  || die "Dependency-Track API not reachable at ${DTRACK_API_URL}. Run ./scripts/start.sh" "${EXIT_SERVICE_UNAVAILABLE}"
require_ready=(--require-ready)
((${#inconclusive_flag[@]})) && require_ready=()
dt_cli datasources --out "${reports}/datasources.json" --markdown "${reports}/datasources.md" ${require_ready[@]+"${require_ready[@]}"} >/dev/null \
  || die "Data sources not READY → results would be INCONCLUSIVE. Run 'Mirror now' in DT UI (Administration → Vulnerability Sources) or pass --allow-inconclusive." $?

# pipeline <app> <variant> <phase> <project-name> <project-version> <report-prefix> [extra upload flags…]
pipeline() {
  local app="$1" variant="$2" phase="$3" project="$4" version="$5" prefix="$6"; shift 6
  local bom="${ARTIFACTS_DIR}/sbom/${phase}/${app}.cdx.json" dir="${reports}/${app}"
  mkdir -p "${dir}"

  # Only the patched sample can be built; the vulnerable SBOM is the recorded one.
  if [[ "${skip_generate}" == false && "${variant}" == patched ]]; then
    case "${app}" in
      javascript-app) "${REPO_ROOT}/scripts/generate-npm-sbom.sh" --compare-tools ;;
      java-app)       "${REPO_ROOT}/scripts/generate-maven-sbom.sh" ;;
    esac
  fi
  [[ -f "${bom}" ]] || die "SBOM not found: ${bom#"${REPO_ROOT}/"}" "${EXIT_CONFIG}"

  stage "Stage 4. Validate SBOM (${app}/${variant})"
  "${REPO_ROOT}/scripts/validate-sbom.sh" "${bom}" --report-name "${phase}-${app}" $(expected_purls "${app}" "${variant}")

  stage "Stage 5+6. Upload SBOM and check analysis status (${project}@${version})"
  dt_cli upload --bom "${bom}" --project-name "${project}" --project-version "${version}" \
    --tags "poc,$(ecosystem "${app}")" --out "${dir}/${prefix}.json" --markdown "${dir}/${prefix}.md" \
    ${inconclusive_flag[@]+"${inconclusive_flag[@]}"} "$@"
}

ecosystem() { [[ "$1" == java-app ]] && echo maven || echo npm; }

expected_purls() { # PURLs that MUST be in the SBOM (Phase 4 acceptance check)
  case "$1/$2" in
    javascript-app/vulnerable) echo "--expect-purl pkg:npm/lodash@4.17.20 --expect-purl pkg:npm/minimist@1.2.5 --expect-purl pkg:npm/minimist@0.0.8 --expect-purl pkg:npm/semver@5.3.0" ;;
    javascript-app/patched)    echo "--expect-purl pkg:npm/lodash@4.18.1 --expect-purl pkg:npm/minimist@1.2.8 --expect-purl pkg:npm/semver@5.7.2" ;;
    java-app/vulnerable)       echo "--expect-purl pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1 --expect-purl pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.13.2" ;;
    java-app/patched)          echo "--expect-purl pkg:maven/org.apache.logging.log4j/log4j-core@2.26.1 --expect-purl pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.23.0" ;;
  esac
}

run_app() {
  local app="$1" project="poc-$1" dir="${reports}/$1"

  stage "######## ${app}: Scenario A (recorded vulnerable SBOM) ########"
  pipeline "${app}" vulnerable before "${project}" 1.0.0 A-vulnerable

  stage "######## ${app}: Scenario B (patched, new project version) ########"
  pipeline "${app}" patched after "${project}" 1.0.1 B-patched --latest

  stage "######## ${app}: Approach 2 — re-upload to the SAME project version ########"
  dt_cli upload --bom "${ARTIFACTS_DIR}/sbom/before/${app}.cdx.json" --project-name "${project}-reupload" --project-version main \
    --tags "poc,$(ecosystem "${app}"),reupload" --out "${dir}/R1-reupload-vulnerable.json" --markdown "${dir}/R1-reupload-vulnerable.md" ${inconclusive_flag[@]+"${inconclusive_flag[@]}"}
  dt_cli upload --bom "${ARTIFACTS_DIR}/sbom/after/${app}.cdx.json" --project-name "${project}-reupload" --project-version main \
    --tags "poc,$(ecosystem "${app}"),reupload" --out "${dir}/R2-reupload-patched.json" --markdown "${dir}/R2-reupload-patched.md" ${inconclusive_flag[@]+"${inconclusive_flag[@]}"}

  stage "######## ${app}: Scenario C (re-analysis, no new BOM) ########"
  dt_cli reanalyze --project-name "${project}" --project-version 1.0.0 \
    --out "${dir}/C-reanalysis.json" --markdown "${dir}/C-reanalysis.md" ${inconclusive_flag[@]+"${inconclusive_flag[@]}"}

  stage "######## ${app}: Before/After comparison ########"
  dt_cli compare --before "${dir}/A-vulnerable.json" --after "${dir}/B-patched.json" \
    --out "${dir}/comparison.json" --markdown "${dir}/comparison.md"
}

[[ -z "${only}" || "${only}" == javascript ]] && run_app javascript-app
[[ -z "${only}" || "${only}" == java ]] && run_app java-app

stage "Summary"
for dir in "${reports}"/javascript-app "${reports}"/java-app; do
  [[ -f "${dir}/A-vulnerable.json" ]] || continue
  for f in "${dir}"/A-vulnerable.json "${dir}"/B-patched.json "${dir}"/C-reanalysis.json "${dir}"/R2-reupload-patched.json; do
    [[ -f "${f}" ]] && jq -r --arg f "${f#"${REPO_ROOT}/"}" \
      '"\($f): phase=\(.run.phase) verdict=\(.report.verdict) findings=\(.report.findings|length) \(.report.bySeverity|to_entries|map("\(.key)=\(.value)")|join(" "))"' "${f}"
  done
  jq -r '"  comparison: resolved=\(.resolved|length) remaining=\(.remaining|length) introduced=\(.introduced|length)"' "${dir}/comparison.json"
done
ok "PoC run complete. Dashboard: ${DTRACK_FRONTEND_URL:-http://localhost:8081}"
