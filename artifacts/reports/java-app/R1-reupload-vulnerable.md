# Findings: poc-java-app-reupload@main

- 생성 시각: 2026-11-29T08:18:31.754Z
- 프로젝트 UUID: `d75e8886-5af1-46f1-9408-e1ef17edf72f`
- 판정(verdict): **VULNERABLE**
- 데이터 소스 준비 상태: READY

## 처리 단계 (상태 머신 타임라인)

| 단계 | 시각 | 상세 |
|---|---|---|
| SUBMITTED | 2026-11-29T08:18:26.575Z |  |
| UPLOAD_ACCEPTED | 2026-11-29T08:18:26.607Z | token=01a22662-4ea8-7a1f-8a5e-a9580555e919 |
| BOM_PROCESSED | 2026-11-29T08:18:31.637Z | lastBomImport=2026-11-29T08:18:26.708Z |
| ANALYSIS_COMPLETED | 2026-11-29T08:18:31.637Z | after 5s |

## 데이터 소스

| 데이터 소스 | 상태 | 최근 실행 | 완료 시각 | 비고 |
|---|---|---|---|---|
| osv | READY | COMPLETED | 2026-11-29T08:15:34.396Z |  |

## 위험도별 건수

| CRITICAL | HIGH | MEDIUM | LOW | INFO | UNASSIGNED |
|---|---|---|---|---|---|
| 2 | 11 | 13 | 0 | 0 | 0 |

## Dependency-Track 프로젝트 메트릭 (current)

| components | vulnerableComponents | vulnerabilities | critical | high | medium | low | unassigned | inheritedRiskScore |
|---|---|---|---|---|---|---|---|---|
| 6 | 4 | 26 | 2 | 11 | 13 | 0 | 0 | 114 |

## Findings

| Severity | Component | Version | Vuln ID | Source | Aliases / 참조 CVE | CVSSv3 | 영향 범위 (DT) | 수정 버전 (DT) | Latest | Analyzer | Analysis |
|---|---|---|---|---|---|---|---|---|---|---|---|
| CRITICAL | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-7rjr-3q55-vv33 | GITHUB | CVE-2021-44228, CVE-2021-45046 | 9 | >= 2.4.0, < 2.12.2 [OSV]; >= 2.13.0, < 2.16.0 [OSV]; < 2.3.1 [OSV] | 2.12.2, 2.16.0, 2.3.1 | 2.26.1 | internal | NOT_SET |
| CRITICAL | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-jfh8-c2jp-5v3q | GITHUB | CVE-2021-44228 | 10 | >= 2.4, < 2.12.2 [OSV]; >= 2.13.0, < 2.15.0 [OSV]; >= 2.0-beta9, < 2.3.1 [OSV] | 2.12.2, 2.15.0, 2.3.1 | 2.26.1 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-7hhh-6rmp-j9qf | GITHUB | CVE-2026-89425 | 7.5 | >= 2.8.0, < 2.18.11 [OSV]; >= 2.19.0, < 2.21.7 [OSV]; >= 2.22.0, < 2.22.3 [OSV] | 2.18.11, 2.21.7, 2.22.3 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-h46c-h94j-95f3 | GITHUB | CVE-2025-52999 |  | < 2.15.0 [OSV] | 2.15.0 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-core | 2.13.2 | GHSA-r7wm-3cxj-wff9 | GITHUB | CVE-2026-68494 |  | < 2.18.8 [OSV]; >= 2.19.0, < 2.21.4 [OSV] | 2.18.8, 2.21.4 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-57j2-w4cx-62h2 | GITHUB | CVE-2020-36518 | 7.5 | < 2.12.6.1 [OSV]; >= 2.13.0, < 2.13.2.1 [OSV] | 2.12.6.1, 2.13.2.1 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-cxp5-3px4-pw24 | GITHUB | CVE-2026-91777 | 7.5 | >= 2.5.0, < 2.18.11 [OSV]; >= 2.19.0, < 2.21.7 [OSV]; >= 2.22.0, < 2.22.3 [OSV] | 2.18.11, 2.21.7, 2.22.3 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-j3rv-43j4-c7qm | GITHUB | CVE-2026-54512 | 8.1 | >= 2.19.0, < 2.21.4 [OSV]; >= 3.0.0, < 3.1.4 [OSV]; >= 2.10.0, < 2.18.8 [OSV] | 2.21.4, 3.1.4, 2.18.8 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-jjjh-jjxp-wpff | GITHUB | CVE-2022-42003 | 7.5 | >= 2.4.0-rc1, < 2.12.7.1 [OSV]; >= 2.13.0, < 2.13.4.2 [OSV] | 2.12.7.1, 2.13.4.2 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-rgv9-q543-rqg4 | GITHUB | CVE-2022-42004 | 7.5 | >= 2.4.0-rc1, < 2.12.7.1 [OSV]; >= 2.13.0, < 2.13.4 [OSV] | 2.12.7.1, 2.13.4 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-rmj7-2vxq-3g9f | GITHUB | CVE-2026-54513 | 8.1 | >= 2.19.0, < 2.21.4 [OSV]; >= 3.0.0, < 3.1.4 [OSV]; >= 2.10.0, < 2.18.8 [OSV] | 2.21.4, 3.1.4, 2.18.8 | 2.23.0 | internal | NOT_SET |
| HIGH | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-wv8q-qhhj-9h54 | GITHUB | CVE-2026-91776 | 7.5 | >= 2.19.0, < 2.21.7 [OSV]; >= 2.22.0, < 2.22.3 [OSV]; >= 2.0.0, < 2.18.11 [OSV] | 2.21.7, 2.22.3, 2.18.11 | 2.23.0 | internal | NOT_SET |
| HIGH | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-p6xc-xr62-6r2g | GITHUB | CVE-2021-45105 | 8.6 | < 2.3.1 [OSV]; >= 2.4.0, < 2.12.3 [OSV]; >= 2.13.0, < 2.17.0 [OSV] | 2.3.1, 2.12.3, 2.17.0 | 2.26.1 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-3wrr-7qpf-2prh | GITHUB | CVE-2026-50193 | 7.5 | >= 2.10.0, < 2.14.0 [OSV] | 2.14.0 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-5gvw-p9qm-jgwh | GITHUB | CVE-2026-59889 | 6.5 | >= 2.0.0-RC1, < 2.18.9 [OSV]; >= 2.19.0, < 2.21.5 [OSV]; >= 2.22.0, < 2.22.1 [OSV] | 2.18.9, 2.21.5, 2.22.1 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-5jmj-h7xm-6q6v | GITHUB | CVE-2026-54515 | 5.3 | >= 2.19.0, < 2.21.5 [OSV]; >= 2.22.0, < 2.22.1 [OSV]; >= 2.8.0, < 2.18.9 [OSV]; >= 3.1.0, < 3.1.4 [OSV] | 2.21.5, 2.22.1, 2.18.9, 3.1.4 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-gx83-3vf8-gh7j | GITHUB | CVE-2026-83557 | 5.6 | >= 2.11.0, < 2.18.10 [OSV]; >= 2.19.0, < 2.21.6 [OSV]; >= 2.22.0, < 2.22.2 [OSV] | 2.18.10, 2.21.6, 2.22.2 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-hgj6-7826-r7m5 | GITHUB | CVE-2026-54514 | 5.3 | >= 2.19.0, < 2.21.4 [OSV]; >= 2.0.0, < 2.18.8 [OSV] | 2.21.4, 2.18.8 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-vvgp-rfg2-7rr6 | GITHUB | CVE-2026-77310 | 5.3 | >= 2.19.0, < 2.21.5 [OSV]; >= 2.22.0, < 2.22.1 [OSV]; >= 2.0.0, < 2.18.9 [OSV] | 2.21.5, 2.22.1, 2.18.9 | 2.23.0 | internal | NOT_SET |
| MEDIUM | com.fasterxml.jackson.core:jackson-databind | 2.13.2 | GHSA-wjgm-6hv5-3cvf | GITHUB | CVE-2026-19032 | 5.3 | >= 2.19.0, < 2.21.6 [OSV]; >= 2.22.0, < 2.22.2 [OSV]; >= 2.8.0, < 2.18.10 [OSV] | 2.21.6, 2.22.2, 2.18.10 | 2.23.0 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-api | 2.14.1 | GHSA-qv9r-c865-cp47 | GITHUB | CVE-2026-49844 |  | >= 2.13.1, < 2.25.5 [OSV]; >= 2.26.0, < 2.26.1 [OSV] | 2.25.5, 2.26.1 | 2.26.1 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-3pxv-7cmr-fjr4 | GITHUB | CVE-2026-34480 |  | >= 2.0-alpha1, < 2.25.4 [OSV]; >= 3.0.0-alpha1, <= 3.0.0-beta3 [OSV] | 2.25.4 | 2.26.1 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-6hg6-v5c8-fphq | GITHUB | CVE-2026-34477 |  | >= 3.0.0-alpha1, <= 3.0.0-beta3 [OSV]; >= 2.12.0, < 2.25.4 [OSV] | 2.25.4 | 2.26.1 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-8489-44mv-ggj8 | GITHUB | CVE-2021-44832 | 6.6 | >= 2.4, < 2.12.4 [OSV]; >= 2.13.0, < 2.17.1 [OSV]; >= 2.0-beta7, < 2.3.2 [OSV] | 2.12.4, 2.17.1, 2.3.2 | 2.26.1 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-h383-gmxw-35v2 | GITHUB | CVE-2026-34479 |  | >= 2.7, < 2.25.4 [OSV]; >= 3.0.0-beta1, <= 3.0.0-beta2 [OSV] | 2.25.4 | 2.26.1 | internal | NOT_SET |
| MEDIUM | org.apache.logging.log4j:log4j-core | 2.14.1 | GHSA-vc5p-v9hr-52mj | GITHUB | CVE-2025-68161 |  | >= 2.0-beta9, < 2.25.3 [OSV] | 2.25.3 | 2.26.1 | internal | NOT_SET |
