# Jenkins 연계

실제 Jenkins 서버는 설치하지 않았습니다. 아래 Pipeline Stage를 로컬 Shell Script로 재현해 실행했고(`./scripts/run-poc.sh`), Jenkinsfile은 예제 파일로만 제공합니다.

| Stage | 로컬 재현 | 실행 결과 |
|---|---|---|
| 1. Install Dependencies | `generate-*-sbom.sh`의 `npm ci --ignore-scripts` / `mvnw dependency:tree` | ✅ |
| 2. Build | `npm run build` / `mvnw clean package` (테스트 포함) | ✅ |
| 3. Generate SBOM | cyclonedx-npm / cyclonedx-maven-plugin (`package` 단계에 바인딩) | ✅ |
| 4. Validate SBOM | `validate-sbom.sh` (공식 스키마 + 그래프 + 기대 PURL) | ✅ |
| 5. Upload SBOM | `upload-sbom.sh` → `POST /api/v1/bom` | ✅ |
| 6. Check Analysis Status | 같은 스크립트 안에서 UPLOAD_ACCEPTED → BOM_PROCESSED → ANALYSIS_COMPLETED 순으로 확인하고, 데이터 소스 준비 상태로 판정 | ✅ |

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
| SBOM 업로드 | `dependencyTrackPublisher artifact:, projectName:/projectVersion:` 또는 `projectId:`. 이름과 버전으로 자동 생성하려면 전역 설정에서 "Auto Create Projects"를 켜야 함 (step 파라미터가 아님) |
| 분석 완료 대기 | `synchronous: true`. 처리가 끝날 때까지 기다린 뒤 findings와 정책 위반을 가져와 빌드 추세와 빌드별 findings 화면에 표시 |
| 빌드 제어 | 동기 모드에서 `unstableTotal{Critical,High,Medium,Low,Unassigned}`, `failedTotal…`, `unstableNew…`, `failedNew…` 임계값과 `warnOnViolationWarn` / `failOnViolationFail` 사용 가능. 7.2.0부터 scripted pipeline이 FAILURE 결과를 재정의할 수 있음 |
| 필요 권한 | BOM_UPLOAD, VIEW_PORTFOLIO, VULNERABILITY_ANALYSIS (필수) + PROJECT_CREATION_UPLOAD, VIEW_VULNERABILITY, VIEW_POLICY_VIOLATION, PORTFOLIO_MANAGEMENT (상황에 따라) |
| 알려진 제약 | Jenkins 2.539부터 기본 적용되는 CSP 때문에 findings/정책 위반 화면이 표시되지 않음. `script-src`에 `unsafe-eval`을 추가해야 함 (README). 데이터 소스 동기화 상태는 확인하지 않음 (README에 해당 기능 없음) |
| 검증 상태 | **NOT_VERIFIED**: Jenkins를 설치하지 않아 실행하지 못함 |

## 방식 비교와 권장

| 기준 | A. 플러그인 없음 | B. 플러그인 |
|---|---|---|
| Jenkins 버전 제약 | 없음 | 2.555.1+, Java 21 (7.x) |
| 업로드, 대기, 게이트 | ✅ (PoC에서 실행 검증함) | ✅ (문서 기준) |
| 동기화 전 결과 보호 | ✅ (exit 7) | ❌ (문서에 없음) |
| 빌드 추세 UI | ❌ | ✅ |
| 이식성 | 높음 | Jenkins 전용 |

권장 방식은 **A를 기본으로** 하고, Jenkins 버전 조건이 맞고 빌드 추세 화면이 필요한 팀만 B를 함께 쓰는 것입니다. B를 쓸 때는 데이터 소스 동기화 상태 확인을 별도 단계로 추가합니다.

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
