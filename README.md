# CycloneDX + OWASP Dependency-Track 라이브러리 취약점 분석 PoC

Jenkins 기반 사내 라이브러리 취약점 관리 시스템을 만들기 전에, **CycloneDX SBOM**과 **OWASP Dependency-Track v5**가 요구사항을 충족하는지 로컬에서 검증하는 PoC입니다.
취약점 분석 엔진을 새로 만들지 않고, 오픈소스 도구의 기능과 연계 가능성만 검증합니다. Jenkins 역할은 Shell Script가 대신합니다.

> ⚠️ `samples/`에는 **의도적으로 취약한 라이브러리**가 들어 있습니다. PoC 전용이므로 배포하거나 실행하지 마세요.
> 빌드는 `npm ci --ignore-scripts`와 `mvn package`만 수행하며, 앱 코드도 외부 입력을 받지 않습니다.

## 빠른 시작

```bash
# 0) 사전 점검 (Node 22.18+, Java 11+, Docker, curl, jq, 외부 네트워크)
./scripts/check-environment.sh

# 1) Dependency-Track 기동 (API :8080, UI :8081, 모두 127.0.0.1에만 바인딩)
cp .env.example .env        # DTRACK_DB_PASSWORD 변경
./scripts/start.sh

# 2) ⚠️ 수동 작업 (최초 1회) — docs/setup-guide.md §3~§5
#    - http://localhost:8081 에서 admin/admin 로그인 → 비밀번호 변경
#    - Service Account 생성 + 최소 권한 부여 + API Key 발급 → .env 의 DTRACK_API_KEY
#    - OSV(npm, Maven) 활성화 + GitHub Advisories(PAT를 Secret으로 등록) → Mirror now
#      (GitHub를 안 쓰면 .env 에 DTRACK_REQUIRED_DATASOURCES=osv. 이 PoC 실행 결과는 OSV 단독 기준)
./scripts/fetch-findings.sh --datasources     # 필수 소스가 READY 인지 확인

# 3) SBOM 생성 (API Key 없이도 실행 가능)
./scripts/generate-npm-sbom.sh               # vulnerable (기본) | patched
./scripts/generate-maven-sbom.sh             # vulnerable (기본) | patched

# 4) 전체 시나리오 (A: 취약 → B: 패치 → 동일 버전 재업로드 → C: 재분석 → 전후 비교)
./scripts/run-poc.sh

# 5) (선택) 로컬 Jenkins에서 실제 파이프라인 보기 → http://localhost:9090
./scripts/start-jenkins.sh                   # .env: JENKINS_ADMIN_PASSWORD, (플러그인 job용) DTRACK_TEAM_API_KEY

# 6) 종료 (데이터 볼륨 유지. 삭제는 --purge)
./scripts/start-jenkins.sh --stop
./scripts/stop.sh
```

결과는 http://localhost:8081 대시보드와 `artifacts/reports/`에서 확인합니다.
판정 결과 요약은 [docs/poc-result.md](docs/poc-result.md)에 있습니다.

## 스크립트

| 스크립트 | Jenkins Stage | 설명 |
|---|---|---|
| `check-environment.sh` | – | 도구 버전, Docker 메모리, `.env`, 외부 네트워크, DT 응답 점검 |
| `start.sh` / `stop.sh` | – | compose 기동 및 준비 대기 / 종료 (`--purge`를 줄 때만 볼륨 삭제) |
| `generate-npm-sbom.sh [variant] [--compare-tools]` | 1~3 | `npm ci --ignore-scripts` → build → cyclonedx-npm. `--compare-tools`를 주면 `npm sbom`과 lockfile-only 결과도 생성 |
| `generate-maven-sbom.sh [variant]` | 1~3 | `dependency:tree`(+`-Dverbose`) 기록 → `mvn package` (cyclonedx-maven-plugin `makeBom`) |
| `validate-sbom.sh <bom> [--expect-purl …]` | 4 | 공식 CycloneDX JSON Schema(strict) 검증, 의존성 그래프 기준 직접/전이 판정, 복수 버전 검출, PURL 확인 |
| `upload-sbom.sh --bom … --project-name … --project-version …` | 5~6 | 업로드 → BOM 처리 → 분석 완료를 단계별로 구분해 대기 → findings 리포트 생성. `--fail-on HIGH`로 빌드 게이트 사용 가능 |
| `fetch-findings.sh` / `--datasources` | – | 업로드 없이 현재 findings 조회 / 데이터 소스 동기화 상태 조회 |
| `reanalyze.sh` | – | 새 빌드나 BOM 없이 기존 인벤토리를 재분석 (Scenario C, nightly job 용도) |
| `run-poc.sh [--only javascript\|java]` | 1~6 | 두 앱에 대해 전체 시나리오 실행 후 근거 파일 저장 |
| `start-jenkins.sh [--stop\|--purge]` | – | 로컬 Jenkins LTS(JCasC 자동 구성, 127.0.0.1:9090)와 두 pipeline job ([jenkins-integration.md §1](docs/jenkins-integration.md#1-로컬-jenkins에서-실행한-결과)) |

### 종료 코드 (Jenkins에서 원인별 분기 가능)

| 코드 | 의미 |
|---|---|
| 0 | 성공 |
| 2 | 설정 또는 사용법 오류 (API Key 미설정 등) |
| 3 | DT 연결 불가 |
| 4 | 인증 실패 또는 권한 부족 |
| 5 | SBOM 검증 실패 또는 DT가 업로드 거부 |
| 6 | 처리 실패 또는 시간 초과 |
| 7 | **INCONCLUSIVE**: 데이터 소스 동기화가 확인되지 않아 결과를 신뢰할 수 없음 |
| 8 | 게이트 실패 (`--fail-on` 기준 이상 취약점 존재) |

## 디렉터리 구조

```
├── docker-compose.yml          # 공식 v5 quickstart 기반 (apiserver, frontend 5.2.2 / postgres 18.7)
├── .env.example                # DTRACK_API_URL, DTRACK_API_KEY, DB 비밀번호, 폴링 설정
├── samples/
│   ├── javascript-app/
│   │   ├── src/                # 공통 소스 (build.mjs = 문법 검사 + 설치 버전 출력)
│   │   ├── vulnerable/         # package.json + package-lock.json (Scenario A)
│   │   └── patched/            # package.json + package-lock.json (Scenario B)
│   └── java-app/
│       ├── mvnw, .mvn/         # Maven Wrapper 3.3.4 → Maven 3.9.16 (sha256 고정)
│       ├── pom.xml             # 부모 POM: 플러그인 버전 고정 + CycloneDX 설정
│       ├── src/                # 공통 소스
│       ├── vulnerable/pom.xml
│       └── patched/pom.xml
├── tools/                      # TypeScript CLI (Node 22 type stripping, 빌드 단계 없음)
│   ├── src/{dtrack,analysis,sbom,report,commands,shared}/
│   └── test/                   # node:test 단위 테스트
├── scripts/                    # Shell 진입점 (Jenkins sh step과 1:1 대응), lib/common.sh
├── jenkins/
│   ├── Jenkinsfile(.plugin)    # Declarative Pipeline (플러그인 없는 방식 / 플러그인 방식)
│   └── local/                  # 로컬 Jenkins: Dockerfile, plugins.txt, casc.yaml, compose.yaml
├── artifacts/
│   ├── sbom/{before,after}/    # 생성된 SBOM (+ alt/: 도구별 비교본)
│   └── reports/                # API 응답 기반 근거 (JSON) 및 요약 (MD)
└── docs/
```

### 초기 설계 대비 변경 사항과 이유

| 변경 | 이유 |
|---|---|
| `samples/*/vulnerable`, `samples/*/patched` 분리 | 패치 전후 lock 파일과 POM을 파일로 고정해 재현성을 확보하고 diff로 비교할 수 있게 함. 작업 디렉터리를 스크립트로 수정하지 않음 |
| `samples/java-app/pom.xml` 부모 POM | 두 변형이 플러그인 버전과 CycloneDX 설정을 공유해 설정 중복을 없앰 |
| Maven Wrapper | Maven을 시스템에 전역 설치하지 않음. Jenkins agent에서도 같은 Maven 버전이 보장됨 |
| `tools/` (TypeScript) | 업로드 후 상태 폴링, 단계 구분, 판정, 비교 로직은 bash+jq로 짜면 유지보수가 어려움. 셸은 진입점 역할만 함 |
| `scripts/reanalyze.sh`, `scripts/lib/common.sh` | Scenario C 단독 실행 (nightly job) / 공통 함수와 종료 코드 계약 |
| `jenkins/Jenkinsfile*`, `jenkins/local/` | Jenkinsfile 예제를 실제 파일로 제공하고, 로컬 Jenkins에서 실행 검증 (초기 범위 밖이었으나 요청에 따라 추가) |
| `docker-compose.yml`의 API 포트 8080 | v5 공식 compose가 API 8080, UI 8081을 사용함 (v4는 반대). 요구사항 예시의 `DTRACK_API_URL=http://localhost:8080`과 일치 |

## 선정 버전 (2026-11-29 기준 최신 안정 버전)

| 구성 요소 | 버전 | 근거 |
|---|---|---|
| Dependency-Track apiserver / frontend | **5.2.2** | GitHub Releases (2026-11-18). 5.0.0 GA는 2026-06-07. 4.14.x는 유지보수 라인 |
| PostgreSQL | 18.7-alpine | 공식 compose가 `postgres:18-alpine` 사용 |
| CycloneDX spec (생성) | **1.6** | DT는 모든 CycloneDX 버전 업로드를 지원. 도구 기본값은 1.7이지만, DT 4.12+, Jenkins 플러그인 등 주변 도구와의 호환성을 고려해 1.6으로 명시 |
| cyclonedx-maven-plugin | 2.9.3 | Maven Central `release` |
| @cyclonedx/cyclonedx-npm | 7.0.1 | Node 20.18 이상, npm 9 이상 필요 |
| @cyclonedx/cyclonedx-library | 10.5.1 | 공식 JSON Schema 검증기 (ajv 8.20.0) |
| Maven (Wrapper) | 3.9.16 | 4.0.0은 아직 RC라서 제외 |
| TypeScript (typecheck 전용) | 7.0.2 | 실행은 Node type stripping으로 함 |

세부 내용: [architecture](docs/architecture.md) · [setup-guide](docs/setup-guide.md) · [dependency-collection](docs/dependency-collection.md) · [vulnerability-analysis](docs/vulnerability-analysis.md) · [dashboard-guide](docs/dashboard-guide.md) · [jenkins-integration](docs/jenkins-integration.md) · [poc-result](docs/poc-result.md)

## 개발

```bash
cd tools && npm ci --ignore-scripts
npm run typecheck && npm test
```
