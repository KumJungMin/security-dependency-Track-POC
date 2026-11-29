#!/usr/bin/env bash
# Jenkins stages 1–3 for the npm sample: Install → Build → Generate SBOM.
#
# Usage: ./scripts/generate-npm-sbom.sh [vulnerable|patched] [--compare-tools] [--stage install|build|sbom]
#   vulnerable (default) → artifacts/sbom/before/javascript-app.cdx.json
#   patched              → artifacts/sbom/after/javascript-app.cdx.json
#   --compare-tools      → also emit `npm sbom` and lockfile-only variants under <phase>/alt/
#   --stage <name>       → run only one stage (lets a CI pipeline show them as separate stages)
source "$(dirname "$0")/lib/common.sh"

variant=vulnerable; compare_tools=false; only_stage=all
while (($#)); do
  case "$1" in
    --compare-tools) compare_tools=true; shift ;;
    --stage) only_stage="${2:?--stage needs install|build|sbom}"; shift 2 ;;
    *) variant="$1"; shift ;;
  esac
done
case "${only_stage}" in all|install|build|sbom) ;; *) die "Unknown stage '${only_stage}'" "${EXIT_CONFIG}" ;; esac
runs() { [[ "${only_stage}" == all || "${only_stage}" == "$1" ]]; }

case "${variant}" in
  vulnerable) phase=before ;;
  patched)    phase=after ;;
  *) die "Unknown variant '${variant}' (expected vulnerable|patched)" "${EXIT_CONFIG}" ;;
esac

require_cmd node npm
app_dir="${REPO_ROOT}/samples/javascript-app/${variant}"
out_dir="${ARTIFACTS_DIR}/sbom/${phase}"
out_file="${out_dir}/javascript-app.cdx.json"
cyclonedx_npm="${TOOLS_DIR}/node_modules/.bin/cyclonedx-npm"
mkdir -p "${out_dir}"

[[ -x "${cyclonedx_npm}" ]] || (cd "${TOOLS_DIR}" && npm ci --ignore-scripts --no-audit --no-fund >&2)

if runs install; then
  stage "Stage 1. Install Dependencies (npm ci, lockfile-exact, lifecycle scripts disabled)"
  # --ignore-scripts: never run install hooks of (intentionally vulnerable) packages.
  (cd "${app_dir}" && npm ci --ignore-scripts --no-audit --no-fund)
fi

if runs build; then
  stage "Stage 2. Build"
  (cd "${app_dir}" && npm run --silent build)
fi

runs sbom || exit 0
stage "Stage 3. Generate SBOM (@cyclonedx/cyclonedx-npm 7.0.1, from node_modules)"
# The generator lives in tools/, not in the app → it does not pollute the app's own SBOM.
(cd "${app_dir}" && "${cyclonedx_npm}" \
  --spec-version 1.6 \
  --output-format JSON \
  --output-reproducible \
  --mc-type application \
  --validate \
  --output-file "${out_file}" \
  package.json)
ok "SBOM written: ${out_file#"${REPO_ROOT}/"}"

if [[ "${compare_tools}" == true ]]; then
  stage "Tool comparison: npm sbom / lockfile-only"
  mkdir -p "${out_dir}/alt"
  (cd "${app_dir}" && npm sbom --sbom-format cyclonedx --sbom-type application > "${out_dir}/alt/npm-sbom.cdx.json")
  (cd "${app_dir}" && npm sbom --sbom-format cyclonedx --sbom-type application --package-lock-only > "${out_dir}/alt/npm-sbom-lockonly.cdx.json")
  (cd "${app_dir}" && "${cyclonedx_npm}" --spec-version 1.6 --output-reproducible --package-lock-only \
     --output-file "${out_dir}/alt/cyclonedx-npm-lockonly.cdx.json" package.json)
  (cd "${app_dir}" && "${cyclonedx_npm}" --spec-version 1.6 --output-reproducible --omit dev \
     --output-file "${out_dir}/alt/cyclonedx-npm-omit-dev.cdx.json" package.json)
  ok "Alternative SBOMs written to ${out_dir#"${REPO_ROOT}/"}/alt/"
fi
