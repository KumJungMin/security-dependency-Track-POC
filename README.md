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

## 디렉터리 구조

```
├── docker-compose.yml      # Dependency-Track (apiserver, frontend, postgres)
├── .env.example            # 환경변수 템플릿 (.env로 복사해서 사용)
├── samples/
│   ├── java-app/           # Maven 샘플 (vulnerable/, patched/, mvnw)
│   └── javascript-app/     # npm 샘플 (vulnerable/, patched/)
├── tools/                  # TypeScript CLI: SBOM 검증, 업로드, 분석 대기, 리포트
├── scripts/                # 실행 진입점 (start, generate-*-sbom, validate, upload, run-poc …)
├── jenkins/
│   ├── Jenkinsfile.plugin  # Dependency-Track 플러그인 파이프라인
│   └── local/              # 로컬 Jenkins (Dockerfile, plugins.txt, casc.yaml, compose.yaml)
└── artifacts/
    ├── sbom/               # 생성된 SBOM (before/, after/)
    └── reports/            # 검증 리포트, API 응답 근거
```
