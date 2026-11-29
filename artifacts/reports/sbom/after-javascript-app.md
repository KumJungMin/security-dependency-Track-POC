# SBOM 검증: artifacts/sbom/after/javascript-app.cdx.json

| 항목 | 값 |
|---|---|
| bomFormat | CycloneDX |
| specVersion | 1.6 |
| serialNumber | - |
| metadata.component | poc-javascript-app@1.0.0 (bom-ref=poc-javascript-app@1.0.0) |
| 스키마 검증 | VALID — @cyclonedx/cyclonedx-library JsonStrictValidator (CycloneDX 1.6) |
| components | 4 |
| direct / transitive / unreachable | 4 / 0 / 0 |
| PURL 없는 컴포넌트 | 0 |
| scope 분포 | (none)=4 |
| 복수 버전 | - |
| 기대 PURL 누락 | - |
| 구조 문제 | - |

## 컴포넌트 (의존성 그래프 기준)

| 관계 | Component | Version | scope | PURL | 경로 (root → …) | 속성 |
|---|---|---|---|---|---|---|
| direct | lodash | 4.18.1 |  | pkg:npm/lodash@4.18.1 | poc-javascript-app@1.0.0 → lodash@4.18.1 | cdx:npm:package:path=node_modules/lodash |
| direct | minimist | 1.2.8 |  | pkg:npm/minimist@1.2.8 | poc-javascript-app@1.0.0 → minimist@1.2.8 | cdx:npm:package:path=node_modules/minimist |
| direct | mkdirp | 0.5.6 |  | pkg:npm/mkdirp@0.5.6 | poc-javascript-app@1.0.0 → mkdirp@0.5.6 | cdx:npm:package:path=node_modules/mkdirp |
| direct | semver | 5.7.2 |  | pkg:npm/semver@5.7.2 | poc-javascript-app@1.0.0 → semver@5.7.2 | cdx:npm:package:development=true, cdx:npm:package:path=node_modules/semver |
