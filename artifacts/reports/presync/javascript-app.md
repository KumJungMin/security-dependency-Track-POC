# Findings: poc-javascript-app-presync@1.0.0

- 생성 시각: 2026-11-29T08:15:42.495Z
- 프로젝트 UUID: `4e0083b9-20c0-4c17-8653-416a5bd4dac4`
- 판정(verdict): **VULNERABLE**
- 데이터 소스 준비 상태: **NOT READY** — 0건이어도 안전으로 판단할 수 없음

## 처리 단계 (상태 머신 타임라인)

| 단계 | 시각 | 상세 |
|---|---|---|
| SUBMITTED | 2026-11-29T08:15:36.999Z |  |
| UPLOAD_ACCEPTED | 2026-11-29T08:15:37.233Z | token=01a2265f-b8cb-794c-90a3-9d109329fe6d |
| BOM_PROCESSED | 2026-11-29T08:15:42.355Z | lastBomImport=2026-11-29T08:15:37.483Z |
| ANALYSIS_COMPLETED | 2026-11-29T08:15:42.355Z | after 5s |

## 데이터 소스

| 데이터 소스 | 상태 | 최근 실행 | 완료 시각 | 비고 |
|---|---|---|---|---|
| osv | READY | COMPLETED | 2026-11-29T08:15:34.396Z |  |
| github | NEVER_MIRRORED | - | - | No mirror run. Enable the source and press "Mirror now" (docs/setup-guide.md §5). |

## 위험도별 건수

| CRITICAL | HIGH | MEDIUM | LOW | INFO | UNASSIGNED |
|---|---|---|---|---|---|
| 2 | 3 | 3 | 0 | 0 | 0 |

## Dependency-Track 프로젝트 메트릭 (current)

| components | vulnerableComponents | vulnerabilities | critical | high | medium | low | unassigned | inheritedRiskScore |
|---|---|---|---|---|---|---|---|---|
| 5 | 4 | 8 | 2 | 3 | 3 | 0 | 0 | 44 |

## Findings

| Severity | Component | Version | Vuln ID | Source | Aliases | CVSSv3 | Vulnerable versions | Patched versions | Analysis |
|---|---|---|---|---|---|---|---|---|---|
| CRITICAL | minimist | 1.2.5 | GHSA-xvch-5gv4-984h | GITHUB |  | 9.8 |  | (DT 레코드에 없음) |  |
| CRITICAL | minimist | 0.0.8 | GHSA-xvch-5gv4-984h | GITHUB |  | 9.8 |  | (DT 레코드에 없음) |  |
| HIGH | lodash | 4.17.20 | GHSA-35jh-r3h4-6jhm | GITHUB |  | 7.2 |  | (DT 레코드에 없음) |  |
| HIGH | lodash | 4.17.20 | GHSA-r5fr-rjxr-66jc | GITHUB |  | 8.1 |  | (DT 레코드에 없음) |  |
| HIGH | semver | 5.3.0 | GHSA-c2qf-rxjj-qqgw | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| MEDIUM | lodash | 4.17.20 | GHSA-29mw-wpgm-hmr9 | GITHUB |  | 5.3 |  | (DT 레코드에 없음) |  |
| MEDIUM | lodash | 4.17.20 | GHSA-xxjr-mmjv-4gpg | GITHUB |  | 6.5 |  | (DT 레코드에 없음) |  |
| MEDIUM | minimist | 0.0.8 | GHSA-vh95-rmgr-6w4m | GITHUB |  | 5.6 |  | (DT 레코드에 없음) |  |
