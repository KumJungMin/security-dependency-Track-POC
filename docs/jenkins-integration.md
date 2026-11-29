# Jenkins 연계

두 단계로 검증했습니다.
1. 셸 스크립트로 Pipeline Stage를 재현했습니다(`./scripts/run-poc.sh`).
2. 이후 **로컬 Docker에 Jenkins LTS 2.580.3을 띄워** 두 Jenkinsfile을 실제로 실행했습니다(2026-11-29, §1).

| Stage | 스크립트 | 실행 결과 |
|---|---|---|
| 1. Install Dependencies | `generate-*-sbom.sh`의 `npm ci --ignore-scripts` / `mvnw dependency:tree` | ✅ |
| 2. Build | `npm run build` / `mvnw clean package` (테스트 포함) | ✅ |
| 3. Generate SBOM | cyclonedx-npm / cyclonedx-maven-plugin (`package` 단계에 바인딩) | ✅ |
| 4. Validate SBOM | `validate-sbom.sh` (공식 스키마 + 그래프 + 기대 PURL) | ✅ |
| 5. Upload SBOM | `upload-sbom.sh` → `POST /api/v1/bom` | ✅ |
| 6. Check Analysis Status | 같은 스크립트 안에서 UPLOAD_ACCEPTED → BOM_PROCESSED → ANALYSIS_COMPLETED 순으로 확인하고, 데이터 소스 준비 상태로 판정 | ✅ |

## 1. 로컬 Jenkins에서 실행한 결과

```bash
./scripts/start.sh            # Dependency-Track
./scripts/start-jenkins.sh    # Jenkins → http://localhost:9090 (admin / .env의 JENKINS_ADMIN_PASSWORD)
./scripts/start-jenkins.sh --stop
```

| 구성 | 내용 |
|---|---|
| 이미지 | `jenkins/jenkins:2.580.3-lts-jdk21`에 Node 22.18.0(SHA-256 검증), jq, unzip 추가 ([`jenkins/local/Dockerfile`](../jenkins/local/Dockerfile)) |
| 플러그인 | configuration-as-code, job-dsl, workflow-aggregator, git, credentials-binding, pipeline-stage-view, pipeline-graph-view, timestamper, **dependency-track 7.2.0** (버전 고정: [`plugins.txt`](../jenkins/local/plugins.txt)) |
| JCasC | 관리자 계정, Credential 2개(`dtrack-api-key` = Service Account 키, `dtrack-team-api-key` = 팀 키), 전역 환경변수 `DTRACK_API_URL=http://apiserver:8080`, 플러그인 전역 설정, Job 2개 ([`casc.yaml`](../jenkins/local/casc.yaml)). 비밀 값은 모두 `.env`에서 컨테이너 환경변수로 주입 |
| 소스 | 저장소를 읽기 전용으로 마운트하고 `file:///repo`의 `poc/dependency-track` 브랜치를 체크아웃. **커밋된 내용만** 빌드됨 |
| 네트워크 | Jenkins 컨테이너가 DT compose 네트워크에 참여. 포트는 `127.0.0.1:9090`에만 바인딩 |
| 실행 위치 | built-in node(executor 2개). **로컬 데모 전용**이며 운영에서는 별도 agent를 써야 함 |

### 1.1 방식 A (`dtrack-poc-no-plugin`) — 실행 결과

근거: [`artifacts/reports/jenkins/dtrack-poc-no-plugin-runs.json`](../artifacts/reports/jenkins/dtrack-poc-no-plugin-runs.json), `no-plugin-build-3-console.txt`

| 빌드 | 파라미터 | 결과 | 단계 |
|---|---|---|---|
| #2 | javascript-app / vulnerable / NONE | SUCCESS | Stage 1~6 모두 SUCCESS. 8건 탐지, 게이트 없음 |
| #3 | java-app / vulnerable / **HIGH** | **UNSTABLE** | Stage 5+6만 UNSTABLE: 26건 탐지 → exit 8 → `unstable(...)` |
| #4 | java-app / patched / HIGH | SUCCESS | 0건 → 통과 |

화면에서 확인할 수 있는 것은 다음과 같습니다.
- Stage View에서 Stage 1~6이 각각 표시되고 단계별 소요 시간이 나옵니다.
- 콘솔 로그에 `UPLOAD_ACCEPTED → BOM_PROCESSED → ANALYSIS_COMPLETED` 진행이 찍힙니다.
- Build Artifacts에 SBOM, `ci-sbom.md`(검증 리포트), `findings.md`가 보관됩니다.
- API Key는 콘솔 로그에서 마스킹됩니다.

### 1.2 방식 B (`dtrack-poc-plugin`) — 실행 결과와 발견 사항

근거: `dtrack-poc-plugin-runs.json`, `plugin-build-3-console.txt`(실패), `plugin-build-5/6-console.txt`(성공)

| 빌드 | 키 | 변형 | 결과 | 원인 |
|---|---|---|---|---|
| #1~#3 | Service Account 키 | vulnerable / patched / vulnerable | FAILURE | 업로드, 처리 대기, **취약점 findings 조회와 저장은 성공** (26 / 0 / 26건이 차트에 표시됨). 그다음 `GET /api/v1/team/self` → **HTTP 400 "Invalid API key supplied"** (`ApiClient.getTeamPermissions`). 그 뒤 단계인 정책 위반 조회와 임계값 판정은 실행되지 않고, 결과와 상관없이 FAILURE |
| #4 | 팀 API Key | vulnerable | FAILURE | `Findings exceed configured thresholds` (CRITICAL ≥ 1 → FAILURE). 의도한 동작 |
| #5 | 팀 API Key | patched | **SUCCESS** | 0건 |
| #6 | 팀 API Key | vulnerable | FAILURE | 임계값 초과. `Evaluating new findings against previous build #5` |

화면에서 확인할 수 있는 것은 다음과 같습니다.
- 빌드 왼쪽 메뉴에 **Dependency-Track Findings**(`/<build>/dependency-track-findings/`)와 **Policy Violations**가 생깁니다.
- Job 페이지 오른쪽 상단에 **취약점 추세 차트와 정책 위반 추세 차트**가 생깁니다. 이 위치(Jenkins의 floating box 영역)는 Jenkins 코어가 정하고, 플러그인에는 위치를 바꾸거나 숨기는 옵션이 없습니다(`JobAction.isTrendVisible()`: 결과가 있는 빌드가 하나라도 있으면 표시). 정책 위반 차트는 정책 위반을 수집한 #4부터 표시됩니다.
- 콘솔 로그에 플러그인 진행 상황(`[DependencyTrack] …`)이 찍힙니다.

**발견 1 — Service Account 키 비호환 (DT 5.2.2 + plugin 7.2.0)**
- 플러그인은 findings를 저장한 **다음에** 권한을 확인하려고 `/api/v1/team/self`를 호출합니다(`DependencyTrackPublisher.publishAnalysisResult`). DT 5.2.2에서 이 API는 팀 API Key에만 응답하고, Service Account 키에는 400을 반환합니다(curl로 직접 재현함).
- 결과적으로 Service Account 키를 쓰면 다음과 같이 됩니다.
  - 취약점 화면과 추세 차트는 나옵니다(`build.xml`에 ResultAction 저장 확인).
  - 정책 위반은 수집되지 않습니다.
  - 빌드가 **항상 FAILURE**로 끝나 게이트로 쓸 수 없습니다.
- 그래서 **플러그인에는 팀 API Key를 써야 합니다.** 이 PoC에서는 팀 `jenkins-plugin`을 만들어 BOM_UPLOAD, PROJECT_CREATION_UPLOAD, VIEW_PORTFOLIO, VIEW_VULNERABILITY, VULNERABILITY_ANALYSIS, VIEW_POLICY_VIOLATION 권한을 주었습니다.
- 2026-11-29 기준 플러그인 저장소에는 이 문제에 대한 이슈가 없습니다. 관련된 열린 이슈로는 workload identity 지원(#480, #485)만 있습니다.
- DT 문서는 신규 자동화 계정으로 Service Account를 권장하므로([Access control](https://github.com/DependencyTrack/docs/blob/main/docs/concepts/access-control.md#service-accounts)) 이 부분은 상충합니다. 플러그인에 이슈를 보고하는 것을 권장합니다.

**발견 2 — 비교 기준은 "이전 성공 빌드"뿐**
- "New findings" 임계값은 이전 빌드 중 **SUCCESS인 빌드**와만 비교합니다(`getPreviousSuccessfulBuild`).
- 따라서 임계값 때문에 FAILURE가 된 빌드는 비교 기준이 되지 않습니다.
- 매 빌드마다 `projectVersion`을 바꾸면 DT 프로젝트가 빌드 수만큼 생깁니다(예: `build-4`, `build-5`, …).

**발견 3 — CSP**
- Jenkins 2.539+의 CSP가 enforce 모드이면 플러그인 화면이 깨집니다(README).
- 로컬에서는 JCasC `security.contentSecurityPolicy.enforce: false`(report-only)로 우회했습니다.
- 운영에서는 report-only로 두지 말고, CSP의 고급 설정으로 필요한 부분만 허용해야 합니다. 이 방법은 검증하지 않았습니다.

**발견 4 — 첫 빌드와 JCasC 재시작**
- Declarative `parameters`는 첫 빌드가 끝난 뒤에 등록됩니다. 그래서 첫 빌드에서는 `params.*`가 null입니다.
- JCasC가 재시작 때 Job을 다시 생성하면, 빌드가 등록해 둔 파라미터가 사라집니다.
- 대응: Jenkinsfile에 기본값 처리(`params.X ?: 'default'`)를 넣고, Job DSL에도 같은 파라미터를 선언했습니다.

## 방식 A: 플러그인 없이 연계 (권장)

예제: [`jenkins/Jenkinsfile`](../jenkins/Jenkinsfile)

| 항목 | 내용 |
|---|---|
| SBOM 생성 | 빌드 도구 명령 그대로 사용 ([dependency-collection.md §5](dependency-collection.md#5-jenkins에-적용할-명령어)) |
| 업로드 | 이 저장소의 `upload-sbom.sh`(Node 22). Node가 없는 agent는 공식 문서의 curl 예제를 사용 ([Uploading BOMs](https://github.com/DependencyTrack/docs/blob/main/docs/guides/user/uploading-boms.md)) |
| API Key | Jenkins Credentials의 *Secret text* (`dtrack-api-key`) → `withCredentials([string(...)])`로 `DTRACK_API_KEY` 환경변수에 주입. 스크립트는 환경변수로만 키를 받으므로 콘솔 로그에는 마스킹되고 명령행에도 남지 않음 |
| 계정 | Service Account(5.2.0+) + 최소 권한 ([setup-guide §4](setup-guide.md#4-최소-권한-api-key-발급-service-account)). API Key 만료 기간을 지정하는 것을 권장 |
| 분석 완료 대기 | 지원함. 토큰 폴링, `DTRACK_POLL_TIMEOUT_SECONDS` |
| 빌드 제어 | 종료 코드로 분기: 8 = 게이트 실패(`--fail-on HIGH`), 7 = INCONCLUSIVE, 3/4/5/6 = 연계 오류. 예제는 7과 8을 UNSTABLE로, 나머지 오류는 FAILURE로 처리 |
| 장점 | Jenkins 버전이나 플러그인에 의존하지 않음. 다른 CI(GitLab 등)에서도 그대로 사용 가능. "동기화 전 0건" 같은 판정 규칙을 직접 정할 수 있음 |
| 단점 | 빌드별 findings 추세 화면이 없음 (`archiveArtifacts`로 리포트만 보관) |

**curl만 쓰는 최소 예** (Node가 없는 agent용, 공식 문서 예제를 바탕으로 함)

```bash
TOKEN=$(curl -sSf -X POST "$DTRACK_API_URL/api/v1/bom" -H "X-Api-Key: $DTRACK_API_KEY" \
  -F "projectName=$PROJECT" -F "projectVersion=$VERSION" -F "autoCreate=true" \
  -F "bom=@bom.json;type=application/json" | jq -r .token)
until s=$(curl -sSf -H "X-Api-Key: $DTRACK_API_KEY" "$DTRACK_API_URL/api/v1/event/token/$TOKEN" | jq -r '.status // "UNKNOWN"'); [[ $s == COMPLETED || $s == FAILED || $s == UNKNOWN ]]; do sleep 5; done
[[ $s == COMPLETED ]] || exit 6
```

주의: 이 최소 예는 데이터 소스 준비 상태를 확인하지 않습니다. 따라서 "0건 = 안전" 오판을 막을 수 없습니다. 운영에서는 `GET /api/v2/vuln-data-sources/{name}/mirror-runs/latest` 확인을 추가해야 합니다.

## 방식 B: Dependency-Track Jenkins Plugin

예제: [`jenkins/Jenkinsfile.plugin`](../jenkins/Jenkinsfile.plugin). 출처: [plugin README (master)](https://github.com/jenkinsci/dependency-track-plugin), 릴리스 v7.2.0 (2026-10-09), `DependencyTrackPublisher.java`

| 항목 | 내용 |
|---|---|
| 설치 요구사항 | Plugin Manager에서 `dependency-track` 설치. 전역 설정에 Backend URL, API Key(Credentials), (Frontend URL), Polling Timeout/Interval, Connection/Response Timeout 입력 |
| Jenkins 버전 호환 | **7.x: DT 4.12 – 5.x, Jenkins 2.555.1+, Java 21+** / 6.x: DT 4.12 – 4.14, Jenkins 2.479.1+, Java 17+ (README Compatibility Matrix). DT v5를 쓰려면 7.x가 필요함 |
| SBOM 업로드 | `dependencyTrackPublisher artifact:, projectName:/projectVersion:` 또는 `projectId:`. 7.0부터 프로젝트 자동 생성이 항상 켜져 있음 (CHANGELOG: "remove the auto-create option. it is now always true"). 실측: `jenkins-plugin-java-app@build-N` 자동 생성 |
| 분석 완료 대기 | `synchronous: true`. 처리가 끝날 때까지 기다린 뒤 findings와 정책 위반을 가져와 빌드 추세와 빌드별 findings 화면에 표시 |
| 빌드 제어 | 동기 모드에서 `unstableTotal{Critical,High,Medium,Low,Unassigned}`, `failedTotal…`, `unstableNew…`, `failedNew…` 임계값과 `warnOnViolationWarn` / `failOnViolationFail` 사용 가능. 7.2.0부터 scripted pipeline이 FAILURE 결과를 재정의할 수 있음 |
| 필요 권한 | BOM_UPLOAD, VIEW_PORTFOLIO, VULNERABILITY_ANALYSIS (필수) + PROJECT_CREATION_UPLOAD, VIEW_VULNERABILITY, VIEW_POLICY_VIOLATION, PORTFOLIO_MANAGEMENT (상황에 따라). **키는 팀 API Key여야 함** (§1.2 발견 1) |
| 알려진 제약 | CSP enforce 모드에서 화면이 깨짐 (§1.2 발견 3). Service Account 키 사용 불가 (발견 1). 비교 기준은 이전 성공 빌드뿐 (발견 2). 데이터 소스 동기화 상태는 확인하지 않음 |
| 검증 상태 | **로컬 Jenkins 2.580.3에서 실행 검증함** (§1.2). 팀 API Key를 쓸 때 업로드, 대기, 임계값 판정, 빌드별 findings 화면, 추세 차트가 동작 |

## 방식 비교와 권장

| 기준 | A. 플러그인 없음 | B. 플러그인 |
|---|---|---|
| Jenkins 버전 제약 | 없음 | 2.555.1+, Java 21 (7.x) |
| 업로드, 대기, 게이트 | ✅ (로컬 Jenkins에서 실행 검증) | ✅ (로컬 Jenkins에서 실행 검증, 팀 키 필요) |
| 계정 유형 | Service Account 키 사용 가능 | **팀 API Key만 가능** |
| 동기화 전 결과 보호 | ✅ (exit 7) | ❌ (문서에 없음) |
| 빌드 추세 UI | ❌ | ✅ |
| 이식성 | 높음 | Jenkins 전용 |

권장 방식은 **A를 기본으로** 하는 것입니다. B는 다음 조건을 모두 받아들일 수 있는 팀만 함께 씁니다.
- Jenkins 2.555.1 이상
- 팀 API Key 사용
- CSP 예외 설정
- 빌드 추세 화면이 필요함

B를 쓸 때는 데이터 소스 동기화 상태 확인을 별도 단계로 추가합니다.

## Node.js 17 레거시 프로젝트

[dependency-collection.md §5.1](dependency-collection.md#51-nodejs-17-레거시-프로젝트-조사-결과-실행-검증은-하지-않음)을 참고하세요. 요약하면 다음과 같습니다.
- Node 17에 번들된 npm 8.11에는 `npm sbom`이 없습니다. cyclonedx-npm 3.x 이상도 Node 20.18 이상을 요구합니다.
- 그래서 **SBOM 생성 단계만 Node 22 컨테이너 agent에서 실행**하는 방식(예: `agent { docker { image 'node:22.18-…' } }`, lockfile 기반)을 권장합니다. 이 방식은 실행 검증하지 않았습니다.
- 업로드 단계(`tools/`)도 Node 22.18 이상이 필요합니다. 따라서 Node 17 agent에서는 curl 방식을 쓰거나 업로드도 같은 컨테이너에서 실행합니다.

## 버전 관리 전략: 같은 버전에 재업로드 vs 버전별 관리

실측: `artifacts/reports/<app>/R1-*, R2-*` (같은 버전) / `A-vulnerable`, `B-patched` (버전 분리)

| 기준 | 같은 프로젝트 버전에 재업로드 (`poc-*-reupload@main`) | 버전별 프로젝트 (`poc-*@1.0.0`, `@1.0.1`) |
|---|---|---|
| 인벤토리 | 업로드할 때마다 **교체됨** (lastBomImport 갱신) | 버전마다 따로 유지 |
| 이전 상태의 finding 목록 | **사라짐** (패치 후 0건만 보임) | 1.0.0에 26건이 그대로 남아 비교 가능 |
| 메트릭 이력 | **남음**: 같은 프로젝트에 2개 시점 (vulnerabilities 26 → 0) (`metrics-history-java-reupload.json`) | 버전마다 따로 기록됨 (1.0.0은 1개 시점) |
| 감사 결정 (analysis) | 같은 프로젝트 안에서 유지 | 버전별 프로젝트마다 따로 저장됨. 새 버전으로 업로드할 때 이전 버전의 결정이 이어지는지, 프로젝트 클론 시 복사되는지는 **이번에 검증하지 않음** |
| 포트폴리오 규모 | 작음 | 빌드마다 버전을 만들면 프로젝트 수가 급증함. 보존 정책(`project-maintenance`의 비활성 프로젝트 삭제)이 필요 |
| 적합한 용도 | 브랜치(main/develop)의 "현재 상태" 추적 | 릴리스나 배포 단위 추적, 배포된 버전의 사후 영향 분석 |

권장 방식은 다음과 같습니다.
- **릴리스 버전**(배포되는 태그)은 버전별로 업로드하고, 가장 최근 것에 `isLatest=true`를 줍니다. PoC에서는 1.0.1에 `isLatest: true`를 설정한 것을 확인했습니다.
- **브랜치 빌드**는 고정 버전(예: `main`)에 재업로드합니다.
- 배포된 과거 버전은 남겨 두어야 새 CVE가 공개됐을 때 스케줄 재분석으로 영향받는 버전을 찾을 수 있습니다.
