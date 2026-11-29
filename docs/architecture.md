# 아키텍처

## 1. 전체 구성

```
┌───────────────────────────── Build (Jenkins 역할 = scripts/*.sh) ───────────────────────────┐
│                                                                                             │
│  samples/java-app (Maven)                        samples/javascript-app (npm)               │
│   ./mvnw package                                   npm ci --ignore-scripts → npm run build   │
│     └─ cyclonedx-maven-plugin 2.9.3 (makeBom)        └─ @cyclonedx/cyclonedx-npm 7.0.1       │
│          └─ target/bom.json                               └─ (node_modules 기반)             │
│                    │                                              │                          │
│                    └──────────► artifacts/sbom/{before,after}/*.cdx.json ◄────────┘          │
│                                              │                                              │
│              tools/ validate  (공식 CycloneDX JSON Schema 1.6 strict + 의존성 그래프 검사)     │
│                                              │                                              │
│              tools/ upload    (REST API, X-Api-Key, 상태 머신으로 처리 단계 추적)              │
└──────────────────────────────────────────────┼──────────────────────────────────────────────┘
                                               │ POST /api/v1/bom (multipart)
                                               ▼
┌──────────────────────── OWASP Dependency-Track 5.2.2 (docker compose) ───────────────────────┐
│  apiserver :8080 (127.0.0.1)                                                                │
│   ├─ BOM import            → 컴포넌트 인벤토리, 의존성 그래프 저장                              │
│   ├─ analyze-project 워크플로 → vuln-analysis (internal analyzer: 로컬 DB에서 PURL/CPE 매칭)    │
│   │                        → policy evaluation → metrics update                              │
│   ├─ Vulnerability data source mirror (주기 작업)                                             │
│   │     OSV  ← storage.googleapis.com   (PoC 사용: npm, Maven 등)                              │
│   │     GitHub Advisories ← api.github.com (PAT 필요, PoC 실행 시 비활성)                       │
│   │     NVD  ← nvd.nist.gov             (CPE 기반, v5 기본 활성 / PoC SBOM엔 CPE 없음)            │
│   └─ REST API v1 (/api/v1) + v2 (/api/v2)                                                    │
│  frontend :8081 (127.0.0.1)  — 기본 대시보드                                                    │
│  postgres 18.7  — 유일한 영속 저장소 (volume: postgres-data), apiserver-data (KEK 등)           │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

v5부터는 PostgreSQL만 필요합니다. v4 시절 Hyades 구조의 Kafka 의존성은 제거됐습니다([ADR-001](https://github.com/DependencyTrack/dependency-track/blob/main/docs/adr/001-drop-kafka-dependency.md)).
분석은 내부의 내구성 있는 워크플로 엔진이 수행합니다([vulnerability-analysis design](https://github.com/DependencyTrack/docs/blob/main/docs/concepts/architecture/design/vulnerability-analysis.md)).

## 2. 업로드 처리 상태 (PoC가 구분하는 단계)

```
SUBMITTED ─► UPLOAD_ACCEPTED ─► BOM_PROCESSED ─► ANALYSIS_COMPLETED
     │              │                  │
     └──────────────┴──────────────────┴─► FAILED | TIMED_OUT
```

| 단계 | 판정 근거 (DT API) |
|---|---|
| UPLOAD_ACCEPTED | `POST /api/v1/bom`이 200과 `token`을 반환함. BOM이 저장만 된 상태 |
| BOM_PROCESSED | `GET /api/v1/project/{uuid}`의 `lastBomImport`가 업로드 직전 값보다 커짐 |
| ANALYSIS_COMPLETED | `GET /api/v1/event/token/{token}`의 `status=COMPLETED`. 이 토큰은 BOM import, 취약점 분석, 정책 평가를 모두 포함함([Uploading BOMs](https://github.com/DependencyTrack/docs/blob/main/docs/guides/user/uploading-boms.md#wait-for-processing-to-finish)) |
| 데이터 신뢰성 (별도 축) | `GET /api/v2/vuln-data-sources/{name}/mirror-runs/latest`의 `status=COMPLETED` |

판정(verdict) 규칙은 다음과 같습니다.

| finding 수 | 데이터 소스 READY | verdict | 종료 코드 |
|---|---|---|---|
| > 0 | 예 | `VULNERABLE` | 0 (`--fail-on` 기준 이상이면 8) |
| > 0 | 아니오 | `VULNERABLE` + 불완전 경고 | 7 (`--allow-inconclusive`이면 0) |
| 0 | 예 | `NO_KNOWN_VULNERABILITIES` | 0 |
| 0 | 아니오 | `INCONCLUSIVE` (안전으로 판정하지 않음) | 7 |

## 3. 코드 구조 (`tools/`)

셸 스크립트는 Jenkins `sh` 단계에 해당하는 진입점 역할만 합니다. 판단 로직은 모두 TypeScript에 있습니다.
TS 파일은 Node 22.18+의 type stripping으로 빌드 없이 실행하고, `tsc --noEmit`(TypeScript 7.0.2)은 타입 검사에만 씁니다.
`erasableSyntaxOnly`를 켜 두었기 때문에 enum, namespace, parameter property는 쓰지 않습니다.

| 모듈 | 역할 | 적용한 패턴 / 원칙 |
|---|---|---|
| `dtrack/client.ts` | REST v1/v2 호출, 인증 헤더, HTTP 상태를 도메인 오류로 변환, findings 페이지네이션 | **Gateway**. workflow 로직은 넣지 않음. `#private` 필드로 API Key를 은닉 |
| `analysis/analysis-tracker.ts` | 처리 단계, 허용된 전이, 타임라인 기록 | **State Machine**. 허용되지 않은 전이는 예외로 처리 |
| `analysis/analysis-workflow.ts` | 업로드/재분석 후 폴링, 단계 전이 | 오케스트레이션 전용. 의존성은 인자로 주입 |
| `shared/poll.ts` | 타임아웃이 있는 폴링 | 시계와 sleep을 주입받아 테스트 가능. 타임아웃은 예외가 아닌 결과값으로 반환 |
| `analysis/data-source-readiness.ts` | 미러링 상태 → READY / MIRRORING / FAILED / NEVER_MIRRORED / UNKNOWN | 보수적 판정 (불확실하면 준비 안 됨) |
| `analysis/findings-report.ts`, `compare.ts` | finding 정리, verdict, 전후 비교 | 순수 함수. 버전 범위는 직접 계산하지 않고 DT 데이터를 표시만 함 |
| `sbom/inspect.ts`, `schema-validator.ts` | 의존성 그래프 BFS로 직접/전이/경로 판정, 복수 버전, PURL 확인 / 공식 스키마 검증 | 순수 함수. scope 값으로 관계를 판단하지 않음 |
| `commands/*` + `cli.ts` | 하위 명령 | **Command**. 각 명령은 `{name, usage, run}` 객체이고 디스패처는 Map 조회만 함 |
| `shared/errors.ts`, `exit-codes.ts` | 오류 → 종료 코드 | 오류 클래스 계층에 종료 코드를 담고, `common.sh`와 같은 계약을 따름 |

제외한 것: Repository, DI 컨테이너, 플러그인 레지스트리 같은 추상화는 넣지 않았습니다. PoC 범위에서는 클라이언트가 하나뿐이라 이득이 없습니다.

## 4. 보안 원칙 적용

| 원칙 | 적용 |
|---|---|
| 자격증명 하드코딩 금지 | API Key, DB 비밀번호는 `.env`(git ignore)나 CI Credentials에서만 읽음. CLI 플래그로는 받지 않아 셸 history나 `ps`에 남지 않음 |
| localhost 바인딩 | `127.0.0.1:8080`, `127.0.0.1:8081`. PostgreSQL은 호스트에 노출하지 않음 |
| 취약 라이브러리 격리 | `samples/`만 해당. `npm ci --ignore-scripts`로 설치 스크립트를 실행하지 않음. 앱은 실행하지 않으며, 코드도 상수만 다루고 외부 입력을 받지 않음 |
| 최소 권한 | Service Account에 6개 권한만 부여 ([setup-guide §4](setup-guide.md#4-최소-권한-api-key-발급-service-account)) |
| 공급망 고정 | 이미지 태그, Maven 플러그인, npm 도구 버전 고정. Maven 배포본은 SHA-256 검증. `npm ci`는 lockfile 그대로 설치 |
