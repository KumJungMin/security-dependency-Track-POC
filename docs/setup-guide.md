# 설치 및 초기 설정 가이드

이 문서는 로컬 macOS에서 Dependency-Track(DT) v5.2.2를 띄우고, PoC 스크립트가 사용할 API Key와 취약점 데이터 소스를 준비하는 절차입니다.
§3~§5는 **웹 UI에서 사람이 직접** 해야 하는 작업입니다. GitHub PAT 같은 개인 자격증명을 다루기 때문에 스크립트로 자동화하지 않았습니다.

## 1. 선행 조건

| 항목 | 요구 버전 | 확인 방법 | 비고 |
|---|---|---|---|
| Docker Desktop | 24+ (검증: 29.7.2), Compose v2 (검증: v5.4.0) | `docker compose version` | 메모리 6GiB 이상 할당 (apiserver 2g 제한 + PostgreSQL) |
| Node.js | **22.18.0 이상** | `node --version` | 22.18부터 TS type stripping이 기본 활성화되어 `tools/`를 빌드 없이 실행할 수 있음. cyclonedx-npm 7은 Node 20.18 이상 필요 |
| npm | 10+ (검증: 10.9.3) | `npm --version` | `npm sbom`은 npm 9.9.0(2023-10)에서 추가됨 ([npm CHANGELOG](https://github.com/npm/cli/blob/v9.9.4/CHANGELOG.md)) |
| Java | 11+ (검증: OpenJDK 11.0.23) | `java -version` | Maven은 설치하지 않아도 됨 (`samples/java-app/mvnw`가 Maven 3.9.16을 받아 SHA-256 검증 후 `~/.m2/wrapper`에 둠) |
| curl, jq | 아무 버전 | | |

```bash
./scripts/check-environment.sh   # 위 항목과 외부 네트워크 접근을 한 번에 점검
```

### 외부 네트워크 (방화벽 허용 대상)

| 용도 | 호스트 | 인증 |
|---|---|---|
| OSV 미러링 | `storage.googleapis.com` | 없음 |
| GitHub Advisory 미러링 | `api.github.com` (GraphQL) | **GitHub PAT 필요** (scope 없음) 또는 GitHub App |
| NVD 미러링 (선택) | `nvd.nist.gov` | 없음 (API Key는 선택) |
| DT 이미지 | `ghcr.io` | 없음 |
| PostgreSQL 이미지 | Docker Hub | 없음 |
| 빌드 | `registry.npmjs.org`, `repo.maven.apache.org` | 없음 |

출처: [Configuring vulnerability sources – Prerequisites](https://github.com/DependencyTrack/docs/blob/main/docs/guides/administration/configuring-vulnerability-sources.md)

## 2. 기동 / 종료

```bash
cp .env.example .env              # DTRACK_DB_PASSWORD를 임의의 값으로 변경
./scripts/start.sh                # docker compose up -d → /api/version 응답까지 대기
./scripts/stop.sh                 # 컨테이너만 종료하고 볼륨(데이터)은 유지
./scripts/stop.sh --purge         # 볼륨까지 삭제 ('purge'를 입력해야 실행됨)
```

| 서비스 | 주소 | 비고 |
|---|---|---|
| API Server | http://localhost:8080 | 127.0.0.1에만 바인딩. 공식 compose의 포트 그대로 |
| Frontend | http://localhost:8081 | 127.0.0.1에만 바인딩 |
| PostgreSQL 18.7 | (외부 미노출) | 볼륨 `postgres-data` |

`docker-compose.yml`은 [공식 quickstart compose](https://github.com/DependencyTrack/docs/blob/main/docs/tutorials/docker-compose.quickstart.yml)를 기반으로 하며, 다음만 바꿨습니다.

- 이미지 태그 고정: 공식 파일의 5.2.1을 5.2.2로, postgres 18-alpine을 18.7-alpine으로
- DB 비밀번호를 `.env`에서 읽도록 변경

v5부터는 PostgreSQL만 있으면 되고, Kafka 같은 다른 부가 서비스는 필요 없습니다([ADR-001](https://github.com/DependencyTrack/dependency-track/blob/main/docs/adr/001-drop-kafka-dependency.md)).

## 3. 첫 로그인

1. http://localhost:8081 접속
2. `admin` / `admin`으로 로그인하면 비밀번호 변경 화면이 뜸 → 새 비밀번호 설정 ([Quick start](https://github.com/DependencyTrack/docs/blob/main/docs/tutorials/quickstart.md))

## 4. 최소 권한 API Key 발급 (Service Account)

DT 5.2.0부터는 자동화용 계정으로 **Service Account**를 권장합니다. 팀 API Key도 계속 지원되지만 Service Account가 그 대안입니다([Access control](https://github.com/DependencyTrack/docs/blob/main/docs/concepts/access-control.md#service-accounts)).

1. **Administration → Access Management → Service Accounts → Create Service Account**
   - 이름 예: `svc:poc-pipeline`. 접두사 `svc:`는 DT가 강제로 붙입니다.
2. 생성한 계정에 아래 **권한만** 부여합니다.

   | 권한 | 사용하는 API | 필요한 경우 |
   |---|---|---|
   | `BOM_UPLOAD` | `POST /api/v1/bom` | 항상 |
   | `PROJECT_CREATION_UPLOAD` | 업로드 시 `autoCreate=true`로 프로젝트 생성 | 프로젝트를 자동 생성할 때 |
   | `VIEW_PORTFOLIO` | 프로젝트 조회, 메트릭, 취약점 상세 | 항상 |
   | `VIEW_VULNERABILITY` | `GET /api/v1/finding/project/{uuid}` | 결과를 조회할 때 |
   | `VULNERABILITY_ANALYSIS` | `POST /api/v1/finding/project/{uuid}/analyze` (재분석) | Scenario C. 감사(audit) 결정 권한도 함께 포함되므로 운영에서는 재분석 전용 키로 분리하는 것을 권장 |
   | `SYSTEM_CONFIGURATION_READ` | `GET /api/v2/vuln-data-sources/{name}/mirror-runs/latest` | 데이터 소스 동기화 상태 확인 (읽기 전용). 이 권한이 없으면 결과는 항상 `INCONCLUSIVE` |

   근거: [Permissions](https://github.com/DependencyTrack/docs/blob/main/docs/reference/permissions.md), [Uploading BOMs](https://github.com/DependencyTrack/docs/blob/main/docs/guides/user/uploading-boms.md), OpenAPI v1/v2 각 operation 설명.
3. **API Keys → 생성**. 키 전체 값은 **이 화면에서 한 번만** 보입니다. 만료 기간(Lifetime)도 지정할 수 있습니다.
4. `.env`의 `DTRACK_API_KEY=`에 붙여넣습니다. `.env`는 `.gitignore` 대상이므로 커밋되지 않습니다.

## 5. 취약점 데이터 소스 설정과 동기화

| 소스 | PoC 사용 | 식별자 | 인증 | 비고 |
|---|---|---|---|---|
| **OSV** | ✅ 필수 (PoC 판정 기준) | PURL | 없음 | GHSA, PyPA, RustSec 등을 통합한 데이터. 생태계(ecosystem)별로 선택해 미러링. 실측: 활성화 후 첫 미러링 약 1분 |
| GitHub Advisories | 선택 (PoC 실행 시 비활성) | PURL | GitHub PAT | GHSA 원본 데이터. OSV가 GHSA를 포함하므로 OSV만으로도 GHSA ID가 탐지됨 (실측) |
| NVD | **v5 기본 활성화** | CPE | 없음 | 첫 기동 직후 자동으로 미러링됨 (실측: 07:52–07:57 UTC, 약 5분). PoC SBOM에는 CPE가 없어서 NVD 출처 finding은 0건 |

출처: [About vulnerability data sources](https://github.com/DependencyTrack/docs/blob/main/docs/concepts/about-vulnerability-data-sources.md)

### 5.1 OSV
1. **Administration → Vulnerability Sources → OSV**
2. Enable을 켜고 Ecosystems에서 **npm**과 **Maven**을 선택
3. **Mirror now**

### 5.2 GitHub Advisories
v5에서는 토큰 같은 자격증명을 화면에 직접 입력하지 않고 **관리형 Secret**으로 등록한 뒤 선택해서 씁니다([Managing secrets](https://github.com/DependencyTrack/docs/blob/main/docs/guides/user/managing-secrets.md)). Secret은 DB에 AES-GCM-256 봉투 암호화로 저장됩니다. 암호화 키(KEK)는 첫 기동 때 자동 생성되어 `apiserver-data` 볼륨에 저장됩니다.

1. GitHub에서 PAT 발급: https://github.com/settings/tokens. scope는 **아무것도 선택하지 않아도 됨**(인증 용도로만 사용)
2. **Administration → Secret Management → Create secret**. 이름 예: `github-advisories-pat`
3. **Administration → Vulnerability Sources → GitHub**에서 Enable을 켜고 API Token에 위 Secret 선택 → **Mirror now**

GitHub를 쓰지 않는다면 `.env`에서 `DTRACK_REQUIRED_DATASOURCES=osv`로 설정합니다. 기본값 `osv,github`를 그대로 두면 GitHub가 `NEVER_MIRRORED`로 남아 모든 결과가 `INCONCLUSIVE`가 됩니다.

### 5.3 동기화 완료 확인
UI의 각 소스 화면에 "Mirrored … / Mirror failed …"가 표시됩니다. API로는 다음처럼 확인합니다.

```bash
./scripts/fetch-findings.sh --datasources
# osv: READY / github: READY 가 되어야 run-poc.sh가 진행됨 (아니면 exit 7)
```

PoC의 판정 규칙은 다음과 같습니다.

- 최신 mirror run이 `COMPLETED`일 때만 `READY`로 봅니다.
- `RUNNING`, `FAILED`, run 없음은 준비되지 않은 것으로 봅니다. 이 상태에서는 취약점이 0건이어도 결과를 `INCONCLUSIVE`로 처리하고 안전하다고 판정하지 않습니다.

## 6. 문제 해결

| 증상 | 원인 / 조치 |
|---|---|
| `exit 2` DTRACK_API_KEY is not set | §4를 수행하고 `.env`에 키 설정 |
| `exit 3` Cannot reach Dependency-Track | `./scripts/start.sh` 실행, `docker compose logs apiserver` 확인 |
| `exit 4` HTTP 401 | 키 오타 또는 만료 |
| `exit 4` HTTP 403 | §4의 권한 누락 (메시지에 표시된 API 기준으로 확인) |
| `exit 5` HTTP 400 | DT가 BOM 스키마 검증에서 거부. 먼저 `./scripts/validate-sbom.sh` 실행 |
| `exit 6` | 처리 실패 또는 `DTRACK_POLL_TIMEOUT_SECONDS` 초과 |
| `exit 7` INCONCLUSIVE | 데이터 소스 미러링이 끝나지 않음 (§5.3) |
