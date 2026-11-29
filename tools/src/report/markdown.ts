import type { AnalysisRun } from '../analysis/analysis-workflow.ts';
import type { Comparison, FindingDelta } from '../analysis/compare.ts';
import type { Readiness } from '../analysis/data-source-readiness.ts';
import type { FindingsReport } from '../analysis/findings-report.ts';
import { Severities } from '../dtrack/types.ts';
import type { BomInsight } from '../sbom/inspect.ts';

/** Markdown renderers for the evidence files under artifacts/reports. Pure functions. */

const esc = (value: unknown): string => String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');

const table = (headers: readonly string[], rows: readonly (readonly unknown[])[]): string =>
  rows.length === 0
    ? '_(없음)_\n'
    : [`| ${headers.join(' | ')} |`, `|${headers.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(esc).join(' | ')} |`)].join('\n') + '\n';

export function renderReadiness(readiness: Readiness): string {
  return table(
    ['데이터 소스', '상태', '최근 실행', '완료 시각', '비고'],
    readiness.sources.map((s) => [
      s.name,
      s.state,
      s.lastRun?.status ?? '-',
      s.lastRun?.completed_at ? new Date(s.lastRun.completed_at).toISOString() : '-',
      s.note ?? '',
    ]),
  );
}

export function renderFindings(report: FindingsReport, run?: AnalysisRun): string {
  const { project, verdict, bySeverity, findings, metrics } = report;
  const lines = [
    `# Findings: ${project.name}@${project.version}`,
    '',
    `- 생성 시각: ${report.generatedAt}`,
    `- 프로젝트 UUID: \`${project.uuid}\``,
    `- 판정(verdict): **${verdict}**`,
    `- 데이터 소스 준비 상태: ${report.readiness.ready ? 'READY' : '**NOT READY** — 0건이어도 안전으로 판단할 수 없음'}`,
    '',
  ];

  if (run) {
    lines.push('## 처리 단계 (상태 머신 타임라인)', '', table(['단계', '시각', '상세'], run.timeline.map((e) => [e.phase, e.at, e.detail ?? ''])));
  }

  lines.push(
    '## 데이터 소스',
    '',
    renderReadiness(report.readiness),
    '## 위험도별 건수',
    '',
    table(Severities, [Severities.map((s) => bySeverity[s])]),
  );

  if (metrics) {
    lines.push(
      '## Dependency-Track 프로젝트 메트릭 (current)',
      '',
      table(['components', 'vulnerableComponents', 'vulnerabilities', 'critical', 'high', 'medium', 'low', 'unassigned', 'inheritedRiskScore'], [
        [metrics.components, metrics.vulnerableComponents, metrics.vulnerabilities, metrics.critical, metrics.high, metrics.medium, metrics.low, metrics.unassigned, metrics.inheritedRiskScore],
      ]),
    );
  }

  lines.push(
    '## Findings',
    '',
    table(
      ['Severity', 'Component', 'Version', 'Vuln ID', 'Source', 'Aliases / 참조 CVE', 'CVSSv3', '영향 범위 (DT)', '수정 버전 (DT)', 'Latest', 'Analyzer', 'Analysis'],
      findings.map((f) => [
        f.severity,
        f.component,
        f.version,
        f.vulnId,
        f.source,
        [...f.aliases, ...f.referencedCves.filter((c) => !f.aliases.includes(c))].join(', '),
        f.cvssV3 ?? '',
        f.vulnerableVersions ?? f.affectedRanges.join('; '),
        f.patchedVersions ?? (f.fixedIn.join(', ') || '(없음)'),
        f.latestVersion ?? '',
        f.analyzer ?? '',
        f.analysisState ?? (f.suppressed ? 'SUPPRESSED' : 'NOT_SET'),
      ]),
    ),
  );
  return lines.join('\n');
}

export function renderComparison(cmp: Comparison): string {
  const rows = (list: readonly FindingDelta[]) => list.map((d) => [d.severity, d.component, d.vulnId, d.beforeVersion ?? '-', d.afterVersion ?? '-']);
  const headers = ['Severity', 'Component', 'Vuln ID', 'Before version', 'After version'];
  return [
    `# Before / After: ${cmp.before.project} → ${cmp.after.project}`,
    '',
    table(['', 'Total', ...Severities], [
      ['Before', cmp.before.total, ...Severities.map((s) => cmp.before.bySeverity[s])],
      ['After', cmp.after.total, ...Severities.map((s) => cmp.after.bySeverity[s])],
    ]),
    `## 해소됨 (RESOLVED): ${cmp.resolved.length}`,
    '',
    table(headers, rows(cmp.resolved)),
    `## 잔존 (REMAINING): ${cmp.remaining.length}`,
    '',
    table(headers, rows(cmp.remaining)),
    `## 신규 (INTRODUCED): ${cmp.introduced.length}`,
    '',
    table(headers, rows(cmp.introduced)),
  ].join('\n');
}

export function renderBomInsight(file: string, insight: BomInsight, schema: { valid: boolean; validator: string }, missing: readonly string[]): string {
  const { counts } = insight;
  return [
    `# SBOM 검증: ${file}`,
    '',
    table(['항목', '값'], [
      ['bomFormat', insight.bomFormat],
      ['specVersion', insight.specVersion],
      ['serialNumber', insight.serialNumber ?? '-'],
      ['metadata.component', insight.root ? `${insight.root.coordinates}@${insight.root.version ?? ''} (bom-ref=${insight.root.bomRef ?? '-'})` : '-'],
      ['스키마 검증', `${schema.valid ? 'VALID' : 'INVALID'} — ${schema.validator}`],
      ['components', counts.components],
      ['direct / transitive / unreachable', `${counts.direct} / ${counts.transitive} / ${counts.unreachable}`],
      ['PURL 없는 컴포넌트', counts.withoutPurl],
      ['scope 분포', Object.entries(counts.byScope).map(([k, v]) => `${k}=${v}`).join(', ')],
      ['복수 버전', insight.multipleVersions.map((m) => `${m.coordinates} [${m.versions.join(', ')}]`).join('; ') || '-'],
      ['기대 PURL 누락', missing.join(', ') || '-'],
      ['구조 문제', insight.problems.join('; ') || '-'],
    ]),
    '## 컴포넌트 (의존성 그래프 기준)',
    '',
    table(
      ['관계', 'Component', 'Version', 'scope', 'PURL', '경로 (root → …)', '속성'],
      insight.components.map((c) => [
        c.relationship,
        c.coordinates,
        c.version,
        c.scope ?? '',
        c.purl ?? '',
        c.path.join(' → '),
        Object.entries(c.properties).map(([k, v]) => `${k}=${v}`).join(', '),
      ]),
    ),
  ].join('\n');
}
