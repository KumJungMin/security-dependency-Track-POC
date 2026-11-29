# SBOM 검증: artifacts/sbom/before/alt/npm-sbom.cdx.json

| 항목 | 값 |
|---|---|
| bomFormat | CycloneDX |
| specVersion | 1.5 |
| serialNumber | urn:uuid:833831a5-1b36-4df6-a912-041811b4c7ef |
| metadata.component | vulnerable@1.0.0 (bom-ref=poc-javascript-app@1.0.0) |
| 스키마 검증 | VALID — @cyclonedx/cyclonedx-library JsonStrictValidator (CycloneDX 1.5) |
| components | 5 |
| direct / transitive / unreachable | 4 / 1 / 0 |
| PURL 없는 컴포넌트 | 0 |
| scope 분포 | required=4, optional=1 |
| 복수 버전 | minimist [0.0.8, 1.2.5] |
| 기대 PURL 누락 | - |
| 구조 문제 | - |

## 컴포넌트 (의존성 그래프 기준)

| 관계 | Component | Version | scope | PURL | 경로 (root → …) | 속성 |
|---|---|---|---|---|---|---|
| direct | lodash | 4.17.20 | required | pkg:npm/lodash@4.17.20 | vulnerable@1.0.0 → lodash@4.17.20 | cdx:npm:package:path=node_modules/lodash |
| direct | minimist | 1.2.5 | required | pkg:npm/minimist@1.2.5 | vulnerable@1.0.0 → minimist@1.2.5 | cdx:npm:package:path=node_modules/minimist |
| direct | mkdirp | 0.5.1 | required | pkg:npm/mkdirp@0.5.1 | vulnerable@1.0.0 → mkdirp@0.5.1 | cdx:npm:package:path=node_modules/mkdirp |
| transitive | minimist | 0.0.8 | required | pkg:npm/minimist@0.0.8 | vulnerable@1.0.0 → mkdirp@0.5.1 → minimist@0.0.8 | cdx:npm:package:path=node_modules/mkdirp/node_modules/minimist |
| direct | semver | 5.3.0 | optional | pkg:npm/semver@5.3.0 | vulnerable@1.0.0 → semver@5.3.0 | cdx:npm:package:path=node_modules/semver, cdx:npm:package:development=true |
