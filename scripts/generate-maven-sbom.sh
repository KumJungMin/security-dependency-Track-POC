#!/usr/bin/env bash
# Jenkins stages 1–3 for the Maven sample: Resolve → Build (package) → SBOM (bound to package).
#
# Usage: ./scripts/generate-maven-sbom.sh [vulnerable|patched]
#   vulnerable (default) → artifacts/sbom/before/java-app.cdx.json
#   patched              → artifacts/sbom/after/java-app.cdx.json
# Also records `mvn dependency:tree` (incl. -Dverbose conflict info) and the JAR content listing
# under artifacts/reports/java-app/ so the SBOM can be compared with Maven's own resolution.
source "$(dirname "$0")/lib/common.sh"

variant="${1:-vulnerable}"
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

stage "Stage 1. Install Dependencies (resolve + record Maven's dependency tree)"
mvnw -q dependency:tree -Dscope=test -DoutputFile="${report_dir}/dependency-tree-${phase}.txt"
mvnw -q dependency:tree -Dverbose -DoutputFile="${report_dir}/dependency-tree-verbose-${phase}.txt"
ok "dependency:tree → ${report_dir#"${REPO_ROOT}/"}/dependency-tree-${phase}.txt (+ -verbose)"

stage "Stage 2+3. Build and Generate SBOM (mvn package → cyclonedx-maven-plugin 2.9.3 makeBom)"
mvnw clean package
cp "${app_root}/${variant}/target/bom.json" "${out_file}"
ok "SBOM written: ${out_file#"${REPO_ROOT}/"}"

# Evidence: the packaged (thin) JAR contains only our classes, not the dependencies in the SBOM.
jar_file="$(ls "${app_root}/${variant}"/target/*.jar)"
(cd "$(dirname "${jar_file}")" && unzip -l "$(basename "${jar_file}")") > "${report_dir}/jar-contents-${phase}.txt"
ok "JAR listing → ${report_dir#"${REPO_ROOT}/"}/jar-contents-${phase}.txt"
