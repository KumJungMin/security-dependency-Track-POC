# SBOM 검증: artifacts/sbom/before/javascript-app.cdx.json

| 항목 | 값 |
|---|---|
| bomFormat | CycloneDX |
| specVersion | 1.6 |
| serialNumber | - |
| metadata.component | poc-javascript-app@1.0.0 (bom-ref=poc-javascript-app@1.0.0) |
| 스키마 검증 | VALID — @cyclonedx/cyclonedx-library JsonStrictValidator (CycloneDX 1.6) |
| components | 5 |
| direct / transitive / unreachable | 4 / 1 / 0 |
| PURL 없는 컴포넌트 | 0 |
| scope 분포 | (none)=5 |
| 복수 버전 | minimist [0.0.8, 1.2.5] |
| 기대 PURL 누락 | - |
| 구조 문제 | - |

## 컴포넌트 (의존성 그래프 기준)

| 관계 | Component | Version | scope | PURL | 경로 (root → …) | 속성 |
|---|---|---|---|---|---|---|
| direct | lodash | 4.17.20 |  | pkg:npm/lodash@4.17.20 | poc-javascript-app@1.0.0 → lodash@4.17.20 | cdx:npm:package:path=node_modules/lodash |
| direct | minimist | 1.2.5 |  | pkg:npm/minimist@1.2.5 | poc-javascript-app@1.0.0 → minimist@1.2.5 | cdx:npm:package:path=node_modules/minimist |
| direct | mkdirp | 0.5.1 |  | pkg:npm/mkdirp@0.5.1 | poc-javascript-app@1.0.0 → mkdirp@0.5.1 | cdx:npm:package:path=node_modules/mkdirp |
| transitive | minimist | 0.0.8 |  | pkg:npm/minimist@0.0.8 | poc-javascript-app@1.0.0 → mkdirp@0.5.1 → minimist@0.0.8 | cdx:npm:package:path=node_modules/mkdirp/node_modules/minimist |
| direct | semver | 5.3.0 |  | pkg:npm/semver@5.3.0 | poc-javascript-app@1.0.0 → semver@5.3.0 | cdx:npm:package:development=true, cdx:npm:package:path=node_modules/semver |
