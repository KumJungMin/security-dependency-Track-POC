# 대시보드 (Dependency-Track 기본 UI) 기능 검증

기본 UI 주소는 http://localhost:8081 입니다. 커스텀 대시보드는 만들지 않았습니다.

## 검증 방법과 한계

- **API 근거:** 화면이 표시하는 데이터는 같은 REST API(v1/v2)에서 옵니다. 그래서 각 항목을 해당 API 응답으로 확인했습니다. 원본은 `artifacts/reports/api-evidence/`, `artifacts/reports/<app>/`에 있습니다.
- **UI 육안 확인:** 이 PoC 작업 환경에서는 브라우저 화면을 직접 볼 수 없었습니다. 그래서 화면에 실제로 그렇게 표시되는지는 **NOT_VERIFIED**로 남겼습니다. 아래 "UI 위치" 열을 따라 담당자가 화면을 보고 확인한 뒤 [poc-result.md](poc-result.md)의 상태를 갱신해야 합니다.
- **화면 이름:** frontend 5.2.2 `src/i18n/locales/en.json`의 라벨 기준입니다.

상태 값의 의미: SUPPORTED(기본 기능으로 확인 가능), PARTIAL(일부 정보만 확인 가능), UNSUPPORTED(별도 구현 필요), NOT_VERIFIED(실제로 검증하지 못함)

| 항목 | API 근거 (실측) | API 상태 | UI 위치 (확인 경로) | UI 육안 |
|---|---|---|---|---|
| Java / JavaScript 프로젝트 구분 | 프로젝트 8개, 태그 `maven` / `npm`, 이름 `poc-java-app` / `poc-javascript-app` (`projects.json`) | SUPPORTED | Projects 목록 → 태그 필터, 이름 검색 | NOT_VERIFIED |
| 프로젝트별 컴포넌트 목록 | `GET /api/v1/component/project/{uuid}` → 5개 (minimist 0.0.8과 1.2.5 따로 표시) (`js-1.0.0-components.json`) | SUPPORTED | Project → Components | NOT_VERIFIED |
| 프로젝트별 취약점 개수 | project metrics `vulnerabilities=26`, critical 2 / high 11 / medium 13 (`*/A-vulnerable.json` `.report.metrics`) | SUPPORTED | Project → Overview, Projects 목록의 Vulnerabilities 열 | NOT_VERIFIED |
| Critical / High / Medium / Low | finding마다 `severity`, CVSSv3 점수와 벡터, CWE, EPSS 필드 | SUPPORTED | Project → Audit Vulnerabilities | NOT_VERIFIED |
| 현재 설치 버전 | `component.version` (SBOM에 기록된 해석 후 버전) | SUPPORTED | Components, Audit Vulnerabilities | NOT_VERIFIED |
| 취약점 식별자와 상세 설명, 공식 권고 링크 | `vulnId`(GHSA-…), `description`, `references`(NVD, 벤더 권고, GHSA 링크) | SUPPORTED | Audit Vulnerabilities → 행 펼치기 / Vulnerabilities → 상세 | NOT_VERIFIED |
| CVE ↔ GHSA 대응 | `aliases`가 비어 있음 (OSV alias sync 기본 꺼짐) | **PARTIAL** | 상세 화면의 Aliases | NOT_VERIFIED |
| 취약점 영향 범위 | `affectedComponents[]`에 PURL별 버전 범위와 출처(OSV) | SUPPORTED | Vulnerability 상세 → Affected Components | NOT_VERIFIED |
| 패치 버전 | `patchedVersions`=null. 범위 상한(`versionEndExcluding`)과 `latestVersion`으로 판단 가능 | **PARTIAL** | Affected Components 범위, Components의 Latest Version | NOT_VERIFIED |
| 전이 의존성 확인 | `GET /api/v1/dependencyGraph/project/{uuid}/directDependencies`는 직접 의존성 4개를 반환하고 minimist@0.0.8은 포함하지 않음. mkdirp 컴포넌트의 `directDependencies`에 minimist@0.0.8이 들어 있음 (`js-1.0.0-direct-deps.json`, `js-1.0.0-components.json`) | SUPPORTED | Project → Dependency Graph | NOT_VERIFIED |
| 취약점 조치 / 감사 상태 | finding마다 `analysis.state`(현재 NOT_SET), `isSuppressed`. 결정 입력은 `PUT /api/v1/analysis`(VULNERABILITY_ANALYSIS 권한) | SUPPORTED (조회만 확인, 입력은 미실행) | Audit Vulnerabilities → Analysis State, Suppressed | NOT_VERIFIED |
| 프로젝트별 위험도 변화 추이 | `GET /api/v1/metrics/project/{uuid}/days/N`. 재업로드 프로젝트에 2개 시점 기록 (vulnerabilities 26 → 0) (`metrics-history-java-reupload.json`) | SUPPORTED | Project → Overview 차트 | NOT_VERIFIED |
| 전체(포트폴리오) 현황 | `GET /api/v1/metrics/portfolio/current`가 08:20Z 기준 **아직 0** (`portfolio-metrics.json`) | **PARTIAL (지연)** | Dashboard (홈) | NOT_VERIFIED |
| 업데이트 전후 취약점 변화 | 버전별 프로젝트(1.0.0 / 1.0.1)와 동일 버전 메트릭 이력 모두 가능. "해소/잔존/신규" 같은 diff 화면은 없음 | **PARTIAL** | 버전 선택기로 두 버전을 오가며 비교 | NOT_VERIFIED |

### 관찰 사항

- **포트폴리오 메트릭 지연:** 포트폴리오 집계는 `dt.task.portfolio-metrics-update.cron`(기본 `10 * * * *`, 매시 10분) 주기로 갱신됩니다. 반면 프로젝트 메트릭은 분석 워크플로의 마지막 단계(metrics update)에서 바로 갱신됩니다. 그래서 업로드 직후 홈 Dashboard에는 0으로 보일 수 있습니다.
- **재분석 버튼:** UI 프로젝트 화면에 **Reanalyze**(`message.project_reanalyze`)가 있습니다. API의 `POST /api/v1/finding/project/{uuid}/analyze`와 같은 기능입니다.

## 기본 UI에 없는 기능과 REST API로 구현할 수 있는지

방침에 따라 아무것도 구현하지 않고, API로 가능한지만 조사했습니다. 이 PoC의 `compare` 명령은 근거 리포트용 CLI이며 대시보드가 아닙니다.

| 없는 기능 | API로 구현 가능 여부 | 사용할 API |
|---|---|---|
| 업데이트 전후 finding diff (해소 / 잔존 / 신규) | 가능 (PoC `tools compare`로 확인) | `GET /api/v1/finding/project/{uuid}` × 2 |
| CVE와 GHSA 중복 묶어서 보기 | 가능 (alias sync를 켜는 것이 전제) | finding의 `vulnerability.aliases` |
| "최소 안전 버전" 추천 | 부분적으로 가능 (모든 finding 범위의 상한 중 최댓값과 `latestVersion` 비교). 버전 비교 로직을 직접 만들어야 하므로 이 PoC의 원칙과 충돌 | `affectedComponents`, `component.latestVersion` |
| 생태계(npm/Maven)별 전사 통계 | 가능 | 프로젝트 태그 + `GET /api/v1/metrics/project/{uuid}/current` |
| 팀별 화면 | 기본 기능 (Portfolio Access Control, team ACL) | `/api/v1/acl/mapping` |
