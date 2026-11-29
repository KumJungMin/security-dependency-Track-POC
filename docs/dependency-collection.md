# 의존성 수집 (Java/Maven, JavaScript/npm)과 SBOM 구조

모든 수치는 이 저장소의 실제 산출물을 근거로 합니다.
- SBOM: `artifacts/sbom/**`
- 검증 리포트: `artifacts/reports/sbom/*.md`
- Maven tree와 JAR 목록: `artifacts/reports/java-app/*.txt`

## 1. 테스트 대상 선정

공식 권고는 OSV API(`api.osv.dev/v1/query`, GHSA 원문 포함)로 2026-11-29에 확인했습니다.

### npm (`samples/javascript-app`)

| 케이스 | vulnerable | 대표 권고 | patched | 비고 |
|---|---|---|---|---|
| 직접 의존성 | `lodash@4.17.20` | GHSA-35jh-r3h4-6jhm (CVE-2021-23337), GHSA-29mw-wpgm-hmr9 (CVE-2020-28500) | `4.18.1` | 4.17.21도 이후 권고(CVE-2025-13465, CVE-2026-4800) 때문에 취약하므로 4.18.1 선택 |
| 전이 의존성 | `mkdirp@0.5.1` → `minimist@0.0.8` (mkdirp가 **정확한 버전으로 고정**) | GHSA-xvch-5gv4-984h (CVE-2021-44906), GHSA-vh95-rmgr-6w4m (CVE-2020-7598) | `mkdirp@0.5.6` (→ `minimist ^1.2.6`) | |
| 복수 버전 | `minimist@1.2.5`(직접) + `minimist@0.0.8`(전이) | GHSA-xvch-5gv4-984h | `minimist@1.2.8` 하나로 통합 | |
| devDependency | `semver@5.3.0` | GHSA-c2qf-rxjj-qqgw (CVE-2022-25883) | `5.7.2` | 같은 major 라인의 최소 수정 버전 |

### Maven (`samples/java-app`)

| 케이스 | vulnerable | 대표 권고 | patched |
|---|---|---|---|
| 직접 의존성 (compile) | `log4j-core:2.14.1` | GHSA-jfh8-c2jp-5v3q (CVE-2021-44228) 등 8건 | `2.26.1` |
| 직접 의존성 (compile) | `jackson-databind:2.13.2` | GHSA-57j2-w4cx-62h2 (CVE-2020-36518), GHSA-jjjh-jjxp-wpff (CVE-2022-42003) 등 | `2.23.0` |
| 버전 충돌 해결 | `jackson-datatype-jsr310:2.12.3` → databind, core, annotations 2.12.3 | – | 2.23.0으로 정렬 |
| 전이 의존성 | `log4j-api:2.14.1`, `jackson-core:2.13.2` | GHSA-qv9r-c865-cp47, GHSA-7hhh-6rmp-j9qf 등 | 같이 상향됨 |
| test scope | `junit:4.12` | GHSA-269g-pwp5-87pp (CVE-2020-15250) | `4.13.2` |

## 2. Maven: 해석된 버전과 SBOM 비교

`./scripts/generate-maven-sbom.sh`는 실행할 때 `dependency:tree`(일반 / `-Dverbose`), SBOM, JAR 목록을 함께 남깁니다.

**`mvn dependency:tree -Dverbose` (vulnerable)** — `artifacts/reports/java-app/dependency-tree-verbose-before.txt`

```
com.example.poc:poc-java-app:jar:1.0.0
+- org.apache.logging.log4j:log4j-core:jar:2.14.1:compile
|  \- org.apache.logging.log4j:log4j-api:jar:2.14.1:compile
+- com.fasterxml.jackson.core:jackson-databind:jar:2.13.2:compile
|  +- com.fasterxml.jackson.core:jackson-annotations:jar:2.13.2:compile
|  \- com.fasterxml.jackson.core:jackson-core:jar:2.13.2:compile
+- com.fasterxml.jackson.datatype:jackson-datatype-jsr310:jar:2.12.3:compile
|  +- (com.fasterxml.jackson.core:jackson-annotations:jar:2.12.3:compile - omitted for conflict with 2.13.2)
|  +- (com.fasterxml.jackson.core:jackson-core:jar:2.12.3:compile - omitted for conflict with 2.13.2)
|  \- (com.fasterxml.jackson.core:jackson-databind:jar:2.12.3:compile - omitted for conflict with 2.13.2)
\- junit:junit:jar:4.12:test
   \- org.hamcrest:hamcrest-core:jar:1.3:test
```

**SBOM (`artifacts/sbom/before/java-app.cdx.json`)** — 컴포넌트 6개 (직접 3, 전이 3)

| tree 항목 | SBOM 포함 | 이유 |
|---|---|---|
| log4j-core 2.14.1, jackson-databind 2.13.2, jsr310 2.12.3 | ✅ direct | |
| log4j-api 2.14.1, jackson-annotations 2.13.2, jackson-core 2.13.2 | ✅ transitive | **충돌 해결 뒤 선택된 2.13.2**만 들어가고, 2.12.3은 들어가지 않음 |
| junit 4.12, hamcrest-core 1.3 (test) | ❌ | `includeTestScope=false` (플러그인 기본값을 POM에 명시). **그래서 test scope의 junit 취약점은 DT에서 탐지되지 않음** |

결론적으로 SBOM은 Maven이 **해석을 끝낸 결과**(nearest-wins 적용 후)를 담습니다. 선언된 버전 목록이 아닙니다.

### 2.1 SBOM, 실제 JAR, 빌드 플러그인의 차이

| 대상 | 내용 | 근거 |
|---|---|---|
| Maven 프로젝트 의존성 | compile, runtime, provided, system scope의 해석 결과 (test 제외) | SBOM |
| 실제 패키징된 JAR | `poc-java-app-1.0.0.jar`에는 **앱 클래스만** 들어 있음 (thin jar). 의존성은 런타임 classpath로 따로 공급됨 | `artifacts/reports/java-app/jar-contents-before.txt` |
| Maven 빌드 플러그인 | compiler, surefire, cyclonedx 등 플러그인과 그 의존성은 **SBOM에 포함되지 않음**. 플러그인 자체는 `metadata.tools`에만 기록됨 | `jq .metadata.tools artifacts/sbom/before/java-app.cdx.json` |

추가로 알아둘 점입니다.
- fat jar(shade/spring-boot repackage)는 SBOM과 실제 배포물이 다를 수 있습니다. relocation이나 일부 클래스만 포함하는 경우가 그렇습니다.
- `provided` scope(예: servlet API)는 SBOM에 들어가지만 배포물에는 없습니다.
- 운영 환경에서 실제로 무엇이 배포되는지를 기준으로 하려면 배포 아티팩트에서 따로 SBOM을 만들어 비교해야 합니다. 예를 들어 컨테이너 이미지는 Syft/Trivy로 생성할 수 있습니다. 이 비교는 이번 PoC 범위 밖입니다.
- 멀티 모듈 프로젝트는 `makeAggregateBom` 골을 씁니다. 이번 PoC 샘플은 단일 모듈이라 `makeBom`을 사용했습니다.

PURL에는 `?type=jar` 한정자가 붙습니다(`pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1?type=jar`). 한정자가 있어도 DT의 PURL 매칭에는 영향이 없습니다. DT는 type, namespace, name과 버전만 비교합니다([About vulnerability data sources](https://github.com/DependencyTrack/docs/blob/main/docs/concepts/about-vulnerability-data-sources.md#purl-matching)). 실제로 26건이 탐지됐습니다.

## 3. npm: `npm sbom`과 `@cyclonedx/cyclonedx-npm` 비교

`./scripts/generate-npm-sbom.sh <variant> --compare-tools`의 실제 출력(`artifacts/sbom/before/alt/`)을 기준으로 비교했습니다.

| 항목 | cyclonedx-npm 7.0.1 (기본 선정) | npm sbom (npm 10.9.3) |
|---|---|---|
| CycloneDX spec | 1.2~1.7 중 선택 (PoC: **1.6**) | **1.5 고정** |
| 재현성 | `--output-reproducible` 지원 (serialNumber와 timestamp 제거로 같은 입력이면 같은 출력) | serialNumber가 매번 무작위로 생성됨 |
| 생성 시 자체 스키마 검증 | `--validate` | 없음 |
| node_modules 중첩 표현 | 중첩 `components`로 표현 (`node_modules/mkdirp/node_modules/minimist`) | 평탄화(flat) |
| devDependency 표시 | 속성 `cdx:npm:package:development=true`, scope 없음 | `scope: optional` + 같은 속성 |
| dev 제외 | `--omit dev` (실측: 5 → 4 컴포넌트) | `--omit dev` |
| Node/npm 요구사항 | Node ≥ 20.18, npm ≥ 9 | npm ≥ 9.9.0 |
| 도구 위치 | `tools/`에 고정 설치 → 앱 SBOM에 도구가 섞이지 않음 | npm 내장 |

**cyclonedx-npm을 기본으로 정한 이유**
1. spec 버전을 명시적으로 고정할 수 있습니다(요구사항 4.5).
2. 재현 가능한 출력이 나옵니다.
3. 생성 단계에서 바로 검증합니다.
4. 중첩 구조로 복수 버전이 설치된 실제 위치가 드러납니다.

두 도구 모두 결과 SBOM은 공식 스키마 검증을 통과했습니다(`artifacts/reports/sbom/before-alt-npm-sbom.md`). 둘 다 PoC 용도로 쓸 수 있는 수준입니다.

### 3.1 package-lock.json 기반과 node_modules 기반의 차이

| 구분 | lockfile 기반 (`--package-lock-only`) | node_modules 기반 (기본) |
|---|---|---|
| 입력 | lockfile에 기록된 트리 (설치 불필요) | 실제로 설치된 트리 (`npm ls`) |
| 수집되는 정보 | name, version, `resolved`, `integrity`(해시), 라이선스 | 위 항목 + 각 패키지 `package.json`의 author, description, homepage, bugs, repository |
| 실측 차이 (이 프로젝트) | 컴포넌트 5개, 의존성 6개, 해시 5개 | **같은 컴포넌트와 그래프**. 메타데이터 필드(author/description/externalReferences)만 추가됨 |
| 장점 | 빠르고, 설치 단계 없이 실행 가능 (레거시 Node 환경 우회) | "실제로 설치된 것"을 증명함 |
| 위험 | lockfile과 실제 설치가 다르면(`npm install`로 lock 갱신 누락, 수동 수정, 플랫폼별 optional 의존성 등) 틀린 결과를 냄 | 설치가 끝나야 실행 가능하고 node_modules 상태에 의존함 |

권장 방식은 다음과 같습니다.
- CI에서는 `npm ci`(lockfile 그대로 설치) 뒤에 node_modules 기반으로 생성합니다. 이렇게 하면 두 방식의 결과가 같아집니다.
- lockfile 기반은 빌드 환경을 바꿀 수 없을 때의 대안으로 씁니다.

## 4. SBOM 주요 필드 (CycloneDX 1.6)

| 필드 | 의미 | 실측 예 (npm vulnerable) |
|---|---|---|
| `bomFormat` | 항상 `CycloneDX` | `CycloneDX` |
| `specVersion` | 스키마 버전 | `1.6` |
| `serialNumber` | BOM 고유 ID (urn:uuid) | reproducible 모드에서는 생략됨. Maven 플러그인은 생성함 |
| `metadata.component` | **이 BOM이 설명하는 대상(root)** | `poc-javascript-app@1.0.0` |
| `metadata.tools` | 생성 도구 | npm@10.9.3, cyclonedx-library@10.5.1, cyclonedx-npm@7.0.1 |
| `components[]` | 인벤토리 (npm은 중첩 가능) | 5개 |
| `bom-ref` | BOM 내부 식별자. `dependencies`가 이 값을 참조 | `poc-javascript-app@1.0.0\|minimist@0.0.8` 형태 |
| `group` / `name` / `version` | 좌표. Maven은 groupId가 group, npm은 scope(@org)가 group | `org.apache.logging.log4j` / `log4j-core` / `2.14.1` |
| `purl` | **취약점 매칭 키** | `pkg:npm/lodash@4.17.20`, `pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1?type=jar` |
| `scope` | 런타임 필요 여부 (`required` / `optional` / `excluded`) | Maven: 모두 `required`. cyclonedx-npm: 비어 있음 |
| `dependencies[]` | `{ref, dependsOn[]}` 그래프 | root → lodash, minimist, mkdirp, semver; mkdirp → minimist@0.0.8 |

### 4.1 직접/전이 판정 방법 (scope 값은 사용하지 않음)

`tools/src/sbom/inspect.ts`는 `metadata.component.bom-ref`에서 시작해 `dependencies` 그래프를 BFS로 탐색합니다.
- 깊이 1이면 **direct**, 2 이상이면 **transitive**입니다.
- 각 컴포넌트까지의 최단 경로도 기록합니다. 예: `poc-javascript-app@1.0.0 → mkdirp@0.5.1 → minimist@0.0.8`

`scope`로 판정하지 않는 이유는 다음과 같습니다.
- `scope`는 "런타임에 필요한가"를 나타낼 뿐, 트리에서의 위치를 말하지 않습니다.
- 실측에서도 맞지 않았습니다. Maven SBOM의 전이 의존성은 모두 `required`였고, cyclonedx-npm은 dev 의존성에도 scope를 비워 두었습니다.
- dev와 build 구분은 도구별 속성(`cdx:npm:package:development`)이나 Maven scope 포함 설정으로 확인해야 합니다.

### 4.2 검증 결과

| SBOM | 스키마 (1.6 strict) | 컴포넌트 (direct / transitive) | 복수 버전 | 기대 PURL |
|---|---|---|---|---|
| before/javascript-app | VALID | 5 (4 / 1) | minimist [0.0.8, 1.2.5] | lodash@4.17.20, minimist@1.2.5, minimist@0.0.8, semver@5.3.0 모두 존재 |
| after/javascript-app | VALID | 4 (4 / 0) | 없음 | lodash@4.18.1, minimist@1.2.8, semver@5.7.2 |
| before/java-app | VALID | 6 (3 / 3) | 없음 (충돌이 해결된 결과만 포함) | log4j-core@2.14.1, jackson-databind@2.13.2 |
| after/java-app | VALID | 6 (3 / 3) | 없음 | log4j-core@2.26.1, jackson-databind@2.23.0 |

검증기: `@cyclonedx/cyclonedx-library` 10.5.1 `JsonStrictValidator` (공식 스키마 번들). 상세: `artifacts/reports/sbom/*.md`

## 5. Jenkins에 적용할 명령어

| 생태계 | 명령 |
|---|---|
| npm | `npm ci --ignore-scripts && npm run build && npx --no-install cyclonedx-npm --spec-version 1.6 --output-reproducible --validate --output-file bom.json` (도구는 별도 경로에 고정 설치 권장) |
| Maven | `./mvnw -B package` (POM에 cyclonedx-maven-plugin `makeBom`을 `package` 단계에 바인딩) → `target/bom.json` |

POM을 수정할 수 없을 때는 명령행에서 바로 실행할 수 있습니다. 다만 이 방식은 PoC에서 실행하지 않았습니다.

```
mvn org.cyclonedx:cyclonedx-maven-plugin:2.9.3:makeBom -DschemaVersion=1.6 -DoutputFormat=json
```

### 5.1 Node.js 17 레거시 프로젝트 (조사 결과, 실행 검증은 하지 않음)

| 방법 | 가능 여부 | 근거 |
|---|---|---|
| `npm sbom` | ❌ | Node 17.9.1에 번들된 npm은 8.11.0. `npm sbom`은 npm 9.9.0부터 제공 |
| cyclonedx-npm 3.x 이상 (현재 7.0.1) | ❌ | `engines: node >=20.18.0, npm >=9` |
| cyclonedx-npm **2.1.0 / 1.20.0** | ⚠️ 문서상 가능 | `engines: node >=14, npm 6 - 11`. v1.20.0 README 기준 spec 1.2~1.6 지원. 구버전이라 보안 패치 여부를 따로 확인해야 함 |
| **별도 Node 22 컨테이너에서 `--package-lock-only`** | ✅ 권장 | 빌드는 Node 17 agent에서 하고, SBOM만 Node 22 이미지에서 lockfile 기반으로 생성. lockfileVersion 2(npm 7/8)는 npm 10에서도 읽을 수 있음. §3.1의 lockfile 방식 위험을 받아들여야 하므로 반드시 `npm ci`로 설치한 프로젝트에만 적용 |
