#!/usr/bin/env bash
# Jenkins stage 4: validate a CycloneDX JSON SBOM against the official schema and inspect
# its dependency graph (direct / transitive / multiple versions / PURLs).
#
# Usage: ./scripts/validate-sbom.sh <bom.json> [--expect-purl <purl>]... [--report-name <name>]
# Reports: artifacts/reports/sbom/<name>.{json,md}  (name defaults to the BOM path, e.g. before-java-app)
source "$(dirname "$0")/lib/common.sh"

bom="${1:?Usage: validate-sbom.sh <bom.json> [--expect-purl <purl>]... [--report-name <name>]}"
shift
[[ -f "${bom}" ]] || die "SBOM not found: ${bom}" "${EXIT_CONFIG}"

name="$(basename "$(dirname "${bom}")")-$(basename "${bom}" .cdx.json)"
args=()
while (($#)); do
  case "$1" in
    --report-name) name="${2:?}"; shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done

report_dir="${ARTIFACTS_DIR}/reports/sbom"
# Record the BOM path relative to the repo, so committed evidence carries no local home path.
bom="$(cd "$(dirname "${bom}")" && pwd)/$(basename "${bom}")"
bom="${bom#"${REPO_ROOT}/"}"
cd "${REPO_ROOT}"
dt_cli validate "${bom}" --out "${report_dir}/${name}.json" --markdown "${report_dir}/${name}.md" ${args[@]+"${args[@]}"}
