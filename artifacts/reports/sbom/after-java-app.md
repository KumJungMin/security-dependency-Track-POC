# SBOM 검증: artifacts/sbom/after/java-app.cdx.json

| 항목 | 값 |
|---|---|
| bomFormat | CycloneDX |
| specVersion | 1.6 |
| serialNumber | urn:uuid:1a54c53d-257c-3b8f-ac3e-a11e2e8d8265 |
| metadata.component | com.example.poc:poc-java-app@1.0.0 (bom-ref=pkg:maven/com.example.poc/poc-java-app@1.0.0?type=jar) |
| 스키마 검증 | VALID — @cyclonedx/cyclonedx-library JsonStrictValidator (CycloneDX 1.6) |
| components | 6 |
| direct / transitive / unreachable | 3 / 3 / 0 |
| PURL 없는 컴포넌트 | 0 |
| scope 분포 | required=6 |
| 복수 버전 | - |
| 기대 PURL 누락 | - |
| 구조 문제 | - |

## 컴포넌트 (의존성 그래프 기준)

| 관계 | Component | Version | scope | PURL | 경로 (root → …) | 속성 |
|---|---|---|---|---|---|---|
| direct | org.apache.logging.log4j:log4j-core | 2.26.1 | required | pkg:maven/org.apache.logging.log4j/log4j-core@2.26.1?type=jar | com.example.poc:poc-java-app@1.0.0 → org.apache.logging.log4j:log4j-core@2.26.1 |  |
| transitive | org.apache.logging.log4j:log4j-api | 2.26.1 | required | pkg:maven/org.apache.logging.log4j/log4j-api@2.26.1?type=jar | com.example.poc:poc-java-app@1.0.0 → org.apache.logging.log4j:log4j-core@2.26.1 → org.apache.logging.log4j:log4j-api@2.26.1 |  |
| direct | com.fasterxml.jackson.core:jackson-databind | 2.23.0 | required | pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.23.0?type=jar | com.example.poc:poc-java-app@1.0.0 → com.fasterxml.jackson.core:jackson-databind@2.23.0 |  |
| transitive | com.fasterxml.jackson.core:jackson-annotations | 2.23 | required | pkg:maven/com.fasterxml.jackson.core/jackson-annotations@2.23?type=jar | com.example.poc:poc-java-app@1.0.0 → com.fasterxml.jackson.core:jackson-databind@2.23.0 → com.fasterxml.jackson.core:jackson-annotations@2.23 |  |
| transitive | com.fasterxml.jackson.core:jackson-core | 2.23.0 | required | pkg:maven/com.fasterxml.jackson.core/jackson-core@2.23.0?type=jar | com.example.poc:poc-java-app@1.0.0 → com.fasterxml.jackson.core:jackson-databind@2.23.0 → com.fasterxml.jackson.core:jackson-core@2.23.0 |  |
| direct | com.fasterxml.jackson.datatype:jackson-datatype-jsr310 | 2.23.0 | required | pkg:maven/com.fasterxml.jackson.datatype/jackson-datatype-jsr310@2.23.0?type=jar | com.example.poc:poc-java-app@1.0.0 → com.fasterxml.jackson.datatype:jackson-datatype-jsr310@2.23.0 |  |
