#!/usr/bin/env bash
# Jenkins stages 1–3 for the Maven sample: Resolve → Build (package) → SBOM (bound to package).
#
# Usage: ./scripts/generate-maven-sbom.sh [vulnerable|patched] [--stage install|build|sbom]
#   vulnerable (default) → artifacts/sbom/before/java-app.cdx.json
#   patched              → artifacts/sbom/after/java-app.cdx.json
# Also records `mvn dependency:tree` (incl. -Dverbose conflict info) and the JAR content listing
# under artifacts/reports/java-app/ so the SBOM can be compared with Maven's own resolution.
source "$(dirname "$0")/lib/common.sh"

variant=vulnerable; only_stage=all
while (($#)); do
  case "$1" in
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

require_cmd java
app_root="${REPO_ROOT}/samples/java-app"
pom="${app_root}/${variant}/pom.xml"
out_file="${ARTIFACTS_DIR}/sbom/${phase}/java-app.cdx.json"
report_dir="${ARTIFACTS_DIR}/reports/java-app"
mkdir -p "$(dirname "${out_file}")" "${report_dir}"

mvnw() { "${app_root}/mvnw" -B -ntp -f "${pom}" "$@"; }

if runs install; then
  stage "Stage 1. Install Dependencies (resolve + record Maven's dependency tree)"
  mvnw -q dependency:tree -Dscope=test -DoutputFile="${report_dir}/dependency-tree-${phase}.txt"
  mvnw -q dependency:tree -Dverbose -DoutputFile="${report_dir}/dependency-tree-verbose-${phase}.txt"
  ok "dependency:tree → ${report_dir#"${REPO_ROOT}/"}/dependency-tree-${phase}.txt (+ -verbose)"
fi

case "${only_stage}" in
  all)
    stage "Stage 2+3. Build and Generate SBOM (mvn package → cyclonedx-maven-plugin 2.9.3 makeBom)"
    mvnw clean package ;;
  build)
    stage "Stage 2. Build (mvn package, SBOM goal skipped)"
    mvnw clean package -Dcyclonedx.skip=true ;;
  sbom)
    stage "Stage 3. Generate SBOM (cyclonedx-maven-plugin 2.9.3 makeBom on the resolved project)"
    mvnw org.cyclonedx:cyclonedx-maven-plugin:makeBom@generate-sbom ;;
  install) exit 0 ;;
esac

runs sbom || exit 0
cp "${app_root}/${variant}/target/bom.json" "${out_file}"
ok "SBOM written: ${out_file#"${REPO_ROOT}/"}"

# Evidence: the packaged (thin) JAR contains only our classes, not the dependencies in the SBOM.
jar_file="$(ls "${app_root}/${variant}"/target/*.jar)"
(cd "$(dirname "${jar_file}")" && unzip -l "$(basename "${jar_file}")") > "${report_dir}/jar-contents-${phase}.txt"
ok "JAR listing → ${report_dir#"${REPO_ROOT}/"}/jar-contents-${phase}.txt"
