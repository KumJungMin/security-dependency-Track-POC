# Findings: poc-javascript-app-reupload@main

- 생성 시각: 2026-11-29T08:17:52.936Z
- 프로젝트 UUID: `59603c19-4d3e-40c5-b0a1-2e3a3ce1ab81`
- 판정(verdict): **VULNERABLE**
- 데이터 소스 준비 상태: READY

## 처리 단계 (상태 머신 타임라인)

| 단계 | 시각 | 상세 |
|---|---|---|
| SUBMITTED | 2026-11-29T08:17:47.798Z |  |
| UPLOAD_ACCEPTED | 2026-11-29T08:17:47.826Z | token=01a22661-b72c-7106-97eb-b132d7d69a16 |
| BOM_PROCESSED | 2026-11-29T08:17:52.866Z | lastBomImport=2026-11-29T08:17:47.974Z |
| ANALYSIS_COMPLETED | 2026-11-29T08:17:52.867Z | after 5s |

## 데이터 소스

| 데이터 소스 | 상태 | 최근 실행 | 완료 시각 | 비고 |
|---|---|---|---|---|
| osv | READY | COMPLETED | 2026-11-29T08:15:34.396Z |  |

## 위험도별 건수

| CRITICAL | HIGH | MEDIUM | LOW | INFO | UNASSIGNED |
|---|---|---|---|---|---|
| 2 | 3 | 3 | 0 | 0 | 0 |

## Dependency-Track 프로젝트 메트릭 (current)

| components | vulnerableComponents | vulnerabilities | critical | high | medium | low | unassigned | inheritedRiskScore |
|---|---|---|---|---|---|---|---|---|
| 5 | 4 | 8 | 2 | 3 | 3 | 0 | 0 | 44 |

## Findings

| Severity | Component | Version | Vuln ID | Source | Aliases / 참조 CVE | CVSSv3 | 영향 범위 (DT) | 수정 버전 (DT) | Latest | Analyzer | Analysis |
|---|---|---|---|---|---|---|---|---|---|---|---|
| CRITICAL | minimist | 1.2.5 | GHSA-xvch-5gv4-984h | GITHUB | CVE-2021-44906 | 9.8 | < 0.2.4 [OSV]; >= 1.0.0, < 1.2.6 [OSV] | 0.2.4, 1.2.6 | 1.2.8 | internal | NOT_SET |
| CRITICAL | minimist | 0.0.8 | GHSA-xvch-5gv4-984h | GITHUB | CVE-2021-44906 | 9.8 | < 0.2.4 [OSV]; >= 1.0.0, < 1.2.6 [OSV] | 0.2.4, 1.2.6 | 1.2.8 | internal | NOT_SET |
| HIGH | lodash | 4.17.20 | GHSA-35jh-r3h4-6jhm | GITHUB | CVE-2021-23337 | 7.2 | < 4.17.21 [OSV] | 4.17.21 | 4.18.1 | internal | NOT_SET |
| HIGH | lodash | 4.17.20 | GHSA-r5fr-rjxr-66jc | GITHUB | CVE-2026-4800 | 8.1 | >= 4.0.0, < 4.18.0 [OSV] | 4.18.0 | 4.18.1 | internal | NOT_SET |
| HIGH | semver | 5.3.0 | GHSA-c2qf-rxjj-qqgw | GITHUB | CVE-2022-25883 | 7.5 | >= 2.0.0-alpha, < 5.7.2 [OSV]; >= 6.0.0, < 6.3.1 [OSV]; >= 7.0.0, < 7.5.2 [OSV] | 5.7.2, 6.3.1, 7.5.2 | 7.8.6 | internal | NOT_SET |
| MEDIUM | lodash | 4.17.20 | GHSA-29mw-wpgm-hmr9 | GITHUB | CVE-2020-28500 | 5.3 | >= 4.0.0, < 4.17.21 [OSV] | 4.17.21 | 4.18.1 | internal | NOT_SET |
| MEDIUM | lodash | 4.17.20 | GHSA-xxjr-mmjv-4gpg | GITHUB | CVE-2025-13465 | 6.5 | >= 4.0.0, < 4.17.23 [OSV] | 4.17.23 | 4.18.1 | internal | NOT_SET |
| MEDIUM | minimist | 0.0.8 | GHSA-vh95-rmgr-6w4m | GITHUB | CVE-2020-7598 | 5.6 | < 0.2.1 [OSV]; >= 1.0.0, < 1.2.3 [OSV] | 0.2.1, 1.2.3 | 1.2.8 | internal | NOT_SET |
