# Findings: poc-java-app-presync@1.0.0

- 생성 시각: 2026-11-29T08:15:48.099Z
- 프로젝트 UUID: `e815d1bd-1c93-4d48-92d9-7ac80f4472ac`
- 판정(verdict): **VULNERABLE**
- 데이터 소스 준비 상태: **NOT READY** — 0건이어도 안전으로 판단할 수 없음

## 처리 단계 (상태 머신 타임라인)

| 단계 | 시각 | 상세 |
|---|---|---|
| SUBMITTED | 2026-11-29T08:15:42.877Z |  |
| UPLOAD_ACCEPTED | 2026-11-29T08:15:42.908Z | token=01a2265f-cf36-7946-b360-85fe15d5b8e6 |
| BOM_PROCESSED | 2026-11-29T08:15:47.963Z | lastBomImport=2026-11-29T08:15:43.031Z |
| ANALYSIS_COMPLETED | 2026-11-29T08:15:47.963Z | after 5s |

## 데이터 소스

| 데이터 소스 | 상태 | 최근 실행 | 완료 시각 | 비고 |
|---|---|---|---|---|
| osv | READY | COMPLETED | 2026-11-29T08:15:34.396Z |  |
| github | NEVER_MIRRORED | - | - | No mirror run. Enable the source and press "Mirror now" (docs/setup-guide.md §5). |

## 위험도별 건수

| CRITICAL | HIGH | MEDIUM | LOW | INFO | UNASSIGNED |
|---|---|---|---|---|---|
| 2 | 11 | 13 | 0 | 0 | 0 |

## Dependency-Track 프로젝트 메트릭 (current)

| components | vulnerableComponents | vulnerabilities | critical | high | medium | low | unassigned | inheritedRiskScore |
|---|---|---|---|---|---|---|---|---|
| 6 | 4 | 26 | 2 | 11 | 13 | 0 | 0 | 114 |

## Findings

| Severity | Component | Version | Vuln ID | Source | Aliases | CVSSv3 | Vulnerable versions | Patched versions | Analysis |
|---|---|---|---|---|---|---|---|---|---|
| CRITICAL | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-7rjr-3q55-vv33 | GITHUB |  | 9 |  | (DT 레코드에 없음) |  |
| CRITICAL | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-jfh8-c2jp-5v3q | GITHUB |  | 10 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-7hhh-6rmp-j9qf | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-h46c-h94j-95f3 | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-r7wm-3cxj-wff9 | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-57j2-w4cx-62h2 | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-cxp5-3px4-pw24 | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-j3rv-43j4-c7qm | GITHUB |  | 8.1 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-jjjh-jjxp-wpff | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-rgv9-q543-rqg4 | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-rmj7-2vxq-3g9f | GITHUB |  | 8.1 |  | (DT 레코드에 없음) |  |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-wv8q-qhhj-9h54 | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| HIGH | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-p6xc-xr62-6r2g | GITHUB |  | 8.6 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-3wrr-7qpf-2prh | GITHUB |  | 7.5 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-5gvw-p9qm-jgwh | GITHUB |  | 6.5 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-5jmj-h7xm-6q6v | GITHUB |  | 5.3 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-gx83-3vf8-gh7j | GITHUB |  | 5.6 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-hgj6-7826-r7m5 | GITHUB |  | 5.3 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-vvgp-rfg2-7rr6 | GITHUB |  | 5.3 |  | (DT 레코드에 없음) |  |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-wjgm-6hv5-3cvf | GITHUB |  | 5.3 |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-api | 2.14.1 | GHSA-qv9r-c865-cp47 | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-3pxv-7cmr-fjr4 | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-6hg6-v5c8-fphq | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-8489-44mv-ggj8 | GITHUB |  | 6.6 |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-h383-gmxw-35v2 | GITHUB |  |  |  | (DT 레코드에 없음) |  |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-vc5p-v9hr-52mj | GITHUB |  |  |  | (DT 레코드에 없음) |  |
