import type { FindingRow, FindingsReport } from './findings-report.ts';

/**
 * Before/after comparison of two findings reports (Scenario A vs B).
 * A finding is identified by (component coordinates, vulnerability id) — version is
 * deliberately NOT part of the key, so "same vuln, upgraded component" counts as RESOLVED
 * only if the vuln is gone, and as REMAINING if it still matches the new version.
 */
export interface FindingDelta {
  readonly component: string;
  readonly vulnId: string;
  readonly severity: FindingRow['severity'];
  readonly beforeVersion?: string;
  readonly afterVersion?: string;
}

export interface Comparison {
  readonly before: { readonly project: string; readonly total: number; readonly bySeverity: FindingsReport['bySeverity'] };
  readonly after: { readonly project: string; readonly total: number; readonly bySeverity: FindingsReport['bySeverity'] };
  readonly resolved: readonly FindingDelta[];
  readonly remaining: readonly FindingDelta[];
  readonly introduced: readonly FindingDelta[];
}

const keyOf = (row: FindingRow): string => `${row.component}\u0000${row.vulnId}`;

/** Groups rows by key (one component can appear in several versions → several rows). */
function index(rows: readonly FindingRow[]): Map<string, FindingRow[]> {
  const map = new Map<string, FindingRow[]>();
  for (const row of rows) map.set(keyOf(row), [...(map.get(keyOf(row)) ?? []), row]);
  return map;
}

const versions = (rows: readonly FindingRow[] | undefined): string | undefined =>
  rows?.length ? [...new Set(rows.map((r) => r.version))].join(', ') : undefined;

export function compareReports(before: FindingsReport, after: FindingsReport): Comparison {
  const b = index(before.findings);
  const a = index(after.findings);
  const delta = (key: string): FindingDelta => {
    const sample = (b.get(key) ?? a.get(key))![0]!;
    const beforeVersion = versions(b.get(key));
    const afterVersion = versions(a.get(key));
    return {
      component: sample.component,
      vulnId: sample.vulnId,
      severity: sample.severity,
      ...(beforeVersion ? { beforeVersion } : {}),
      ...(afterVersion ? { afterVersion } : {}),
    };
  };

  const summary = (r: FindingsReport) => ({
    project: `${r.project.name}@${r.project.version}`,
    total: r.findings.length,
    bySeverity: r.bySeverity,
  });

  return {
    before: summary(before),
    after: summary(after),
    resolved: [...b.keys()].filter((k) => !a.has(k)).map(delta),
    remaining: [...b.keys()].filter((k) => a.has(k)).map(delta),
    introduced: [...a.keys()].filter((k) => !b.has(k)).map(delta),
  };
}
