# CycloneDX + OWASP Dependency-Track 라이브러리 취약점 분석 PoC

## 시스템 구조

```mermaid
flowchart LR
    subgraph BUILD["빌드 · Jenkins 또는 scripts/*.sh"]
        direction TB
        JAVA["samples/java-app<br/>Maven"] -->|mvn package| MVNPLUGIN["cyclonedx-maven-plugin"]
        JS["samples/javascript-app<br/>npm"] -->|npm ci| NPMTOOL["cyclonedx-npm"]
        MVNPLUGIN --> BOM[("bom.json<br/>CycloneDX 1.6")]
        NPMTOOL --> BOM
        BOM -->|스키마·PURL 검증| VALIDATE["tools/ validate"]
    end

    subgraph DT["Dependency-Track 5.2.2 · Docker"]
        direction TB
        API["apiserver :8080"] --> INV["인벤토리<br/>프로젝트별 라이브러리"]
        INV -->|PURL + 버전| ANALYZER["내부 분석기"]
        VULNDB[("취약점 DB<br/>PostgreSQL")] -->|취약 버전 범위| ANALYZER
    end

    OSV(["OSV<br/>공개 취약점 DB"]) -.->|주기적 미러링| VULNDB
    VALIDATE -->|POST /api/v1/bom| API

    ANALYZER -->|findings| UI["대시보드<br/>frontend :8081"]
    ANALYZER -->|findings| REPORT["리포트 · Jenkins 플러그인"]
```

## 연계 흐름

**(1) 라이브러리 목록 생성 → (2) 서버에서 취약점 비교 → (3) Jenkins에서 업로드, 판정, 결과 표시**

| 단계 | 담당 | 하는 일 |
|---|---|---|
| 1 | 서비스 개발자 | CycloneDX로 빌드할 때 라이브러리 목록(`bom.json`)을 생성 |
| 2 | 인프라 (Dependency-Track) | 공개 취약점 정보를 주기적으로 수집하고, 업로드된 목록과 비교해 결과를 제공 |
| 3 | Jenkins (플러그인) | `bom.json`을 서버로 보내고, 결과를 받아 빌드를 판정하고 화면에 표시 |

### 1. 라이브러리 목록(SBOM) 생성

| 구분 | 도구 | 설정 |
|---|---|---|
| 백엔드 (Maven) | `cyclonedx-maven-plugin` 2.9.3 | `pom.xml`의 `<build><plugins>`에 추가. `mvn package` 때 `target/bom.json` 생성 ([예시](samples/java-app/pom.xml)) |
| 프론트 (npm) | `@cyclonedx/cyclonedx-npm` 7.0.1 | `package.json` 수정 없이 CI에서 `npm ci` 다음에 `npx`로 실행 ([예시](scripts/generate-npm-sbom.sh)) |

**SBOM(`bom.json`)**은 앱이 사용하는 라이브러리 전체 목록을 표준 형식(CycloneDX)으로 기록한 파일입니다.

- **purl**: 각 라이브러리는 purl이라는 공통 식별자로 기록됩니다. 그래서 언어와 관계없이 같은 방식으로 분석할 수 있습니다.
  예: `pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1`
- **포함 범위**: 직접 사용하는 라이브러리와, 그 라이브러리가 의존하는 간접 의존성이 모두 포함됩니다.
- **취약점 정보**: 들어 있지 않습니다.

### 2. Dependency-Track 서버: 수집과 비교

apiserver(분석), frontend(웹 UI, :8081), PostgreSQL(저장)로 구성되며 Docker로 실행합니다 ([docker-compose.yml](docker-compose.yml)).

| 기능 | 내용 |
|---|---|
| 수집 | 공개 취약점 DB(OSV)에서 패키지별 취약 버전 범위를 하루 1번 내려받아 저장 (기본값: 매일 03:00 UTC) |
| 비교 | 업로드된 목록의 purl과 버전이 취약 범위에 포함되는지 확인. 예: `log4j-core 2.14.1` ∈ `[2.0, 2.15.0)` → 취약 |
| 결과 제공 | 분석 결과(findings)를 저장하고 API와 웹 UI로 제공 |
| 재분석 | 저장된 프로젝트를 24시간마다 다시 분석. 새로 공개된 취약점도 빌드 없이 탐지 |

**OSV**(https://osv.dev)는 Google이 운영하는 무료 오픈소스 취약점 DB입니다.

- **purl과 맞는 이유**: GitHub Advisories 등 여러 출처를 통합하고, 생태계와 패키지 이름 기준으로 기록합니다. 그래서 purl로 바로 비교할 수 있습니다.
- **NVD와의 차이**: 기본으로 켜져 있는 NVD는 CPE라는 다른 식별 체계를 쓰기 때문에 purl 기반 SBOM에서는 결과가 나오지 않습니다.

**최초 설정 (웹 UI)**

1. `admin` / `admin`으로 로그인한 뒤 비밀번호를 변경합니다.
2. **OSV 활성화**
   1. **Administration → Vulnerability Sources → OSV**에서 활성화합니다.
   2. Ecosystems에서 Maven과 npm을 선택합니다.
   3. **Mirror now**를 누릅니다.
3. **팀 API Key 발급**
   1. **Administration → Access Management → Teams**에서 Jenkins용 팀을 만듭니다.
   2. 권한을 부여합니다.
      - `BOM_UPLOAD`
      - `PROJECT_CREATION_UPLOAD`
      - `VIEW_PORTFOLIO`
      - `VIEW_VULNERABILITY`
      - `VULNERABILITY_ANALYSIS`
      - `VIEW_POLICY_VIOLATION`
   3. API Key를 발급합니다.

전체 프로젝트 현황, 결과 검토(Audit), 알림, 권한 관리는 웹 UI(:8081)에서 합니다.

### 3. Jenkins: 업로드, 판정, 표시

| 시점 | 설정 |
|---|---|
| 최초 1회 | `dependency-track` 플러그인 7.2.0 설치 |
| 최초 1회 | 전역 설정에 서버 URL과 팀 API Key(Credential) 등록 ([casc.yaml](jenkins/local/casc.yaml)) |
| 서비스마다 | Jenkinsfile에 `dependencyTrackPublisher` 단계 추가 ([Jenkinsfile.plugin](jenkins/Jenkinsfile.plugin)) |

빌드할 때의 흐름은 다음과 같습니다.

1. 빌드 명령으로 `bom.json`을 생성합니다.
2. 플러그인이 `bom.json`을 서버에 업로드합니다.
3. 서버 분석이 끝날 때까지 기다립니다(`synchronous: true`).
4. 결과를 임계값과 비교해 빌드 결과를 정합니다. 예: `failedTotalCritical: 1`이면 CRITICAL 1건 이상일 때 FAILURE입니다.
5. 빌드 화면에 취약점 목록과 추세 차트를 표시합니다.

```groovy
dependencyTrackPublisher(
  artifact: 'target/bom.json',
  projectName: 'my-backend',
  projectVersion: "build-${env.BUILD_NUMBER}",
  synchronous: true,
  failedTotalCritical: 1,
  unstableTotalHigh: 1
)
```

> 플러그인에는 **팀 API Key**를 사용해야 합니다. Service Account 키를 쓰면 `/api/v1/team/self` 호출이 HTTP 400으로 실패합니다(Dependency-Track 5.2.2, 플러그인 7.2.0에서 확인).

### 실행 예시 (Jenkins)

아래 화면은 취약 버전 샘플(log4j-core 2.14.1, jackson-databind 2.13.2 등)을 빌드한 결과입니다. CRITICAL 2건, HIGH 11건, MEDIUM 13건이 탐지되어 임계값(`failedTotalCritical: 1`)에 따라 빌드가 실패했습니다.

**빌드 상세: 심각도별 요약**

![Jenkins 빌드 상세 화면의 취약점 요약](artifacts/screenshots/jenkins-build-summary.png)

**취약점 목록: 라이브러리, 버전, 취약점 ID, 심각도, CWE**

![Jenkins 플러그인의 취약점 목록 화면](artifacts/screenshots/jenkins-vulnerability-report.png)

> 취약 버전 샘플은 GitHub 보안 경고를 피하기 위해 저장소에서 삭제했습니다. 현재 `samples/`에는 패치 버전만 있으며, 취약 버전의 SBOM은 [artifacts/sbom/before/](artifacts/sbom/before/)에 기록으로 남아 있습니다.

## 디렉터리 구조

```
├── docker-compose.yml      # Dependency-Track (apiserver, frontend, postgres)
├── .env.example            # 환경변수 템플릿 (.env로 복사해서 사용)
├── samples/
│   ├── java-app/           # Maven 샘플 (patched/, mvnw)
│   └── javascript-app/     # npm 샘플 (patched/)
├── tools/                  # TypeScript CLI: SBOM 검증, 업로드, 분석 대기, 리포트
├── scripts/                # 실행 진입점 (start, generate-*-sbom, validate, upload, run-poc …)
├── jenkins/
│   ├── Jenkinsfile.plugin  # Dependency-Track 플러그인 파이프라인
│   └── local/              # 로컬 Jenkins (Dockerfile, plugins.txt, casc.yaml, compose.yaml)
└── artifacts/
    ├── sbom/               # SBOM (before/: 삭제한 취약 버전 기록, after/: 패치 버전)
    ├── reports/            # 검증 리포트, API 응답 근거
    └── screenshots/        # Jenkins 실행 화면
```
