# PoC 결과 보고서

- 실행일: 2026-11-29 (KST 17:15–17:20, UTC 08:15–08:20)
- 환경: macOS (arm64), Docker 29.7.2 (메모리 15GiB / CPU 6), Node 22.18.0, npm 10.9.3, OpenJDK 11.0.23, Maven 3.9.16 (Wrapper)
- 대상: Dependency-Track 5.2.2 (apiserver / frontend), PostgreSQL 18.7
- 데이터 소스: OSV (npm, Maven 등 활성), NVD (v5 기본 활성), GitHub Advisories (**비활성**, PAT 미설정)
- 실행 명령: `DTRACK_REQUIRED_DATASOURCES=osv ./scripts/run-poc.sh` → **exit 0**
- 원본 근거: `artifacts/sbom/**`, `artifacts/reports/**`. JSON 파일은 API 응답 원문이고 MD 파일은 요약입니다.

상태 값의 의미: SUPPORTED(기본 기능으로 확인 가능), PARTIAL(일부 정보만 확인 가능), UNSUPPORTED(별도 구현 필요), NOT_VERIFIED(실제로 검증하지 못함)

## 1. 필수 검증 항목

| 검증 항목 | 기대 결과 | 실제 결과 | 상태 | 근거 및 비고 |
|---|---|---|---|---|
| npm 직접 의존성 수집 | 수집 가능 | lodash@4.17.20, minimist@1.2.5, mkdirp@0.5.1, semver@5.3.0(dev)을 direct로 판정 | SUPPORTED | `artifacts/reports/sbom/before-javascript-app.md` |
| npm 전이 의존성 수집 | 수집 가능 | minimist@0.0.8을 경로 `poc-javascript-app → mkdirp@0.5.1 → minimist@0.0.8`로 수집. 같은 패키지의 **복수 버전**(0.0.8, 1.2.5)도 검출 | SUPPORTED | 같은 파일. cyclonedx-npm은 node_modules 중첩을 그대로 반영 |
| Maven 직접 의존성 수집 | 수집 가능 | log4j-core 2.14.1, jackson-databind 2.13.2, jackson-datatype-jsr310 2.12.3 | SUPPORTED | `artifacts/reports/sbom/before-java-app.md` |
| Maven 전이 의존성 수집 | 수집 가능 | log4j-api 2.14.1, jackson-core 2.13.2, jackson-annotations 2.13.2. **충돌 해결 뒤 선택된 버전**만 포함 (`dependency:tree -Dverbose`의 "omitted for conflict with 2.13.2"와 일치). test scope(junit 4.12)는 제외 | SUPPORTED | `artifacts/reports/java-app/dependency-tree-verbose-before.txt` |
| CycloneDX 형식 표준화 | 가능 | 4개 SBOM 모두 CycloneDX **1.6** JSON, 공식 스키마(strict) 통과. 필수 PURL 확인 통과 (`pkg:npm/lodash@4.17.20`, `pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1` 등) | SUPPORTED | `artifacts/reports/sbom/*.md`. Maven PURL에는 `?type=jar` 한정자가 붙음 |
| SBOM REST API 업로드 | 가능 | 업로드 10회 모두 `UPLOAD_ACCEPTED → BOM_PROCESSED → ANALYSIS_COMPLETED` (약 5초). 재분석 2회는 `UPLOAD_ACCEPTED → ANALYSIS_COMPLETED`. autoCreate, 태그, isLatest 적용됨 | SUPPORTED | `artifacts/reports/*/A-vulnerable.md` 타임라인, `api-evidence/projects.json` |
| npm 취약점 탐지 | 가능 | **8건** (CRITICAL 2, HIGH 3, MEDIUM 3): lodash 4건, minimist 1.2.5 1건, minimist 0.0.8 2건(전이), semver 1건(dev) | SUPPORTED | `artifacts/reports/javascript-app/A-vulnerable.md` |
| Maven 취약점 탐지 | 가능 | **26건** (CRITICAL 2, HIGH 11, MEDIUM 13). Log4Shell GHSA-jfh8-c2jp-5v3q(CVSS 10) 포함. 전이 jackson-core 3건, log4j-api 1건 | SUPPORTED | `artifacts/reports/java-app/A-vulnerable.md` |
| 패치 버전 조회 | 확인 필요 | `patchedVersions` 필드는 **비어 있음**. 영향 범위(`affectedComponents`, 예: `>= 2.13.0, < 2.15.0` [OSV])의 상한과 저장소 최신 버전(`latestVersion`)으로는 판단 가능 | PARTIAL | `api-evidence/vuln-GHSA-jfh8-c2jp-5v3q.json`. 상한 버전도 다른 CVE에 취약할 수 있음 (lodash 4.17.21 사례) |
| 프로젝트별 대시보드 | 가능 | 대시보드의 데이터(프로젝트, 컴포넌트, 위험도, finding 상세, 의존성 그래프, 메트릭 이력)는 API로 확인. **UI 화면은 직접 확인하지 못함.** 포트폴리오 메트릭은 매시 10분에 집계되어 실행 직후에는 0 | PARTIAL | [dashboard-guide.md](dashboard-guide.md). UI 확인 후 갱신 필요 |
| 패치 후 취약점 해소 | 가능 | npm 8건 → **0건** (비교 키 7개 모두 RESOLVED), Maven 26건 → **0건** (26개 RESOLVED). remaining / introduced 0 | SUPPORTED | `artifacts/reports/*/comparison.md`, `B-patched.md` (verdict `NO_KNOWN_VULNERABILITIES`, OSV READY 상태) |
| 빌드 없는 취약점 재분석 | 확인 필요 | 새 BOM 없이 수동 재분석 실행 → 5초 후 COMPLETED, `lastVulnerabilityAnalysis` 갱신, finding 26건 유지(중복 없음). 스케줄 재분석(기본 24시간)은 문서로만 확인. **신규 CVE 공개 후 재탐지는 재현하지 못함** | PARTIAL | `artifacts/reports/*/C-reanalysis.md`, `api-evidence/workflow-runs.json` (`analyze-project-manual:…`) |
| Jenkins 연계 | 확인 필요 | **로컬 Jenkins LTS 2.580.3에서 실제 실행.** 방식 A: Stage 1~6, 게이트 → UNSTABLE(#3) / SUCCESS(#4). 방식 B(plugin 7.2.0): 빌드별 Findings 화면, 추세 차트, 임계값 → FAILURE(#4, #6) / SUCCESS(#5). 단, **플러그인은 Service Account 키로는 실패**(`/api/v1/team/self` 400)해서 팀 API Key가 필요 | SUPPORTED (A) / PARTIAL (B) | [jenkins-integration.md §1](jenkins-integration.md#1-로컬-jenkins에서-실행한-결과), `artifacts/reports/jenkins/` |

## 2. 추가 검증 항목

| 검증 항목 | 결과 | 상태 | 근거 |
|---|---|---|---|
| npm devDependencies 취약점 | semver@5.3.0을 `cdx:npm:package:development=true`로 수집하고 탐지 (GHSA-c2qf-rxjj-qqgw). `--omit dev`로 제외 가능 (5 → 4 컴포넌트) | SUPPORTED | `artifacts/sbom/before/alt/cyclonedx-npm-omit-dev.cdx.json` |
| Maven test scope 취약점 | junit 4.12(GHSA-269g-pwp5-87pp)는 `includeTestScope=false` 때문에 SBOM에 없음 → **탐지되지 않음** (설계상 의도한 동작) | SUPPORTED (제외 동작) | `dependency-tree-before.txt`와 SBOM 비교 |
| 업로드 / BOM 처리 / 분석 완료 단계 구분 | 3단계를 별도 상태로 기록 (lastBomImport 변화, 토큰 COMPLETED) | SUPPORTED | 각 리포트의 "처리 단계" 표 |
| 동기화 전 0건을 안전으로 판정하지 않음 | GitHub `NEVER_MIRRORED` 상태에서 판정 → **exit 7 (INCONCLUSIVE)**. 필수 소스를 OSV로 지정하면 exit 0. 데이터 소스 상태는 공식 v2 API(`mirror-runs/latest`)로 판정 | SUPPORTED | `artifacts/reports/presync/*`, `tools/test/analysis.test.ts` |
| 오류 시 종료 코드 | 키 미설정 2, 잘못된 키 4 (HTTP 401), DT 연결 불가 3 실측 | SUPPORTED | 실행 로그 (부록 A) |
| 데이터 소스 외부 API 실시간 조회 여부 | internal analyzer는 로컬 DB만 사용 (analyzer=`internal`), 외부 analyzer는 비활성 | SUPPORTED | `api-evidence/osv-config.json`, finding의 `attribution` |
| NVD (CPE) 매칭 | NVD 미러링은 완료됐지만 SBOM에 CPE가 0개라 NVD finding은 0건 | SUPPORTED (문서 설명과 일치) | `api-evidence/vuln-NVD-CVE-2021-44228.json`, `nvd-mirror-run-latest.json` |
| CVE ↔ GHSA alias | OSV alias sync가 기본 비활성이라 `aliases=[]`. 다중 소스 중복 finding 상황은 재현하지 못함 | NOT_VERIFIED | [vulnerability-analysis.md §3](vulnerability-analysis.md#3-cve와-ghsa-관계-q5) |
| GitHub Advisories 소스 | PAT 미설정으로 비활성 | NOT_VERIFIED | `api-evidence/github-config.json` |
| 같은 버전 재업로드 vs 버전 분리 | 재업로드 시 인벤토리와 finding은 교체되고 메트릭 이력은 2개 시점(26 → 0)으로 남음. 버전 분리 시 1.0.0과 1.0.1이 모두 남고 1.0.1이 `isLatest` | SUPPORTED | `R1/R2-reupload-*.md`, `api-evidence/metrics-history-*.json` |
| npm sbom과 cyclonedx-npm 비교 | 둘 다 스키마 통과. npm sbom은 spec 1.5 고정, 무작위 serialNumber, 평탄 구조 | SUPPORTED | `artifacts/sbom/*/alt/` |
| lockfile 기반과 node_modules 기반 비교 | 이 프로젝트에서는 컴포넌트와 그래프가 같음. node_modules 기반에만 author, description, externalReferences가 있음 | SUPPORTED | [dependency-collection.md §3.1](dependency-collection.md#31-package-lockjson-기반과-node_modules-기반의-차이) |
| Node 17 레거시 | 조사만 함 (cyclonedx-npm ≤ 2.1.0은 node ≥ 14. 또는 Node 22 컨테이너에서 lockfile 기반 생성) | NOT_VERIFIED | [dependency-collection.md §5.1](dependency-collection.md#51-nodejs-17-레거시-프로젝트-조사-결과-실행-검증은-하지-않음) |

## 3. 결론

1. **빌드 기반 수집:** 요구사항을 충족합니다.
   - Maven: 플러그인 한 개로 해석 후 버전(충돌 해결 반영)을 수집합니다.
   - npm: `npm ci` 뒤 cyclonedx-npm으로 실제 설치 트리(복수 버전, 전이, dev 표시)를 표준 CycloneDX로 만듭니다.
   - 직접/전이 판정은 `dependencies` 그래프로 하며, 이 방법은 신뢰할 수 있었습니다.
2. **취약점 분석:** 요구사항을 충족합니다.
   - OSV만으로 npm과 Maven에서 기대한 취약점이 모두 탐지됐습니다. 패치 후에는 0건이 되어 대상 취약점이 모두 해소됐습니다.
   - 새 빌드 없이 재분석할 수 있습니다.
   - 보완할 점:
     - 패치 버전 전용 필드가 비어 있어 영향 범위 상한으로 해석해야 합니다.
     - CVE ↔ GHSA 연결을 보려면 alias sync를 켜야 합니다.
     - 신규 CVE 재탐지 시나리오는 검증하지 못했습니다.
3. **대시보드:** 데이터는 모두 제공됩니다.
   - 전후 diff 화면이 없습니다. 버전 분리와 메트릭 이력으로 대신 확인할 수 있습니다.
   - 포트폴리오 집계가 최대 1시간 늦을 수 있습니다.
   - UI 화면은 담당자가 직접 확인해야 합니다.
4. **Jenkins:** 로컬 Jenkins LTS에서 두 방식을 모두 실행했습니다.
   - 플러그인 없이 연계하는 방식(A)을 기본으로 권장합니다.
   - 플러그인(B)은 빌드별 findings 화면과 추세 차트를 제공합니다.
   - 다만 B는 DT 5.2의 Service Account 키를 쓸 수 없고(팀 키 필요), CSP 예외 설정이 필요합니다.

### 남은 확인 작업

| # | 작업 | 담당 / 방법 |
|---|---|---|
| 1 | UI 화면 육안 확인 ([dashboard-guide.md](dashboard-guide.md) 표의 "UI 위치") | 담당자 |
| 2 | GitHub Advisories 활성화(PAT) 후 재실행: 소스 2개일 때 중복 finding과 alias 동작 | `DTRACK_REQUIRED_DATASOURCES=osv,github ./scripts/run-poc.sh` |
| 3 | OSV `aliasSyncEnabled=true`로 바꾼 뒤 재분석해 alias 표시 확인 | UI의 Vulnerability Sources → OSV |
| 4 | 신규 취약점 재탐지: Private vulnerability 등록(`VULNERABILITY_MANAGEMENT`) 후 `./scripts/reanalyze.sh` | 별도 권한이 있는 키 필요 |
| 5 | 사내 Jenkins(분리된 agent, CSP enforce 상태)에서 재검증. 플러그인의 Service Account 키 비호환을 플러그인 저장소에 보고 | 사내 Jenkins / 담당자 |

## 부록 A. 실행 로그 발췌

```
# 오류 처리 (API Key 미설정 / 잘못된 키 / 서비스 미기동)
[FAIL] Environment variable DTRACK_API_KEY is not set. ...                         exit=2
[FAIL] GET /api/v1/project/lookup → HTTP 401: API key missing, invalid or expired. exit=4
[FAIL] Cannot reach Dependency-Track at http://localhost:9999 (GET /api/version).  exit=3

# 동기화 미확인 (required=osv,github, GitHub 비활성)
[FAIL] poc-java-app-presync@1.0.0: vulnerability data sources not proven ready (github:NEVER_MIRRORED). 26 finding(s) — result may be incomplete.   exit=7

# run-poc.sh Summary (required=osv)
javascript-app/A-vulnerable.json: phase=ANALYSIS_COMPLETED verdict=VULNERABLE findings=8 CRITICAL=2 HIGH=3 MEDIUM=3
javascript-app/B-patched.json:    phase=ANALYSIS_COMPLETED verdict=NO_KNOWN_VULNERABILITIES findings=0
javascript-app/C-reanalysis.json: phase=ANALYSIS_COMPLETED verdict=VULNERABLE findings=8
  comparison: resolved=7 remaining=0 introduced=0
java-app/A-vulnerable.json:       phase=ANALYSIS_COMPLETED verdict=VULNERABLE findings=26 CRITICAL=2 HIGH=11 MEDIUM=13
java-app/B-patched.json:          phase=ANALYSIS_COMPLETED verdict=NO_KNOWN_VULNERABILITIES findings=0
java-app/C-reanalysis.json:       phase=ANALYSIS_COMPLETED verdict=VULNERABLE findings=26
  comparison: resolved=26 remaining=0 introduced=0
```

npm의 resolved=7과 finding 8건이 다른 이유: 비교 키가 (컴포넌트 좌표, 취약점 ID)이기 때문입니다. minimist 1.2.5와 0.0.8의 GHSA-xvch-5gv4-984h는 같은 키로 묶여 1개로 셉니다.

## 부록 B. 수집 과정에서 발견해 수정한 문제

| 문제 | 조치 |
|---|---|
| `scripts/lib/common.sh`의 `load_env`: 이미 설정된 환경변수가 `.env` 마지막 줄에 있으면 `[[ … ]] && export`의 거짓 결과가 `set -e`에 걸려 스크립트가 출력 없이 exit 1로 끝남 | `if` 문으로 바꾸고 재검증 |
| v5에서 `patchedVersions`가 비어 있음 | 리포트에 DT의 `affectedComponents` 범위와 `latestVersion`을 표시하도록 보완 (값은 표시만 하고 버전을 비교하지 않음) |
| API Key가 git이 추적하는 `.env.example`에 들어감 | `.env`(ignore 대상)로 옮기고 `.env.example`을 비움. 이 키는 작업 대화에 노출됐으므로 PoC 종료 후 폐기 권장 |
