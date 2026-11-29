import type { DependencyTrackClient } from '../dtrack/client.ts';
import { Severities, type Finding, type ProjectMetrics, type Severity, type VulnerabilityAlias, type VulnerabilityDetail } from '../dtrack/types.ts';
import { basePurl } from '../sbom/inspect.ts';
import type { Readiness } from './data-source-readiness.ts';

/**
 * - VULNERABLE              : at least one finding (data completeness may still be unknown)
 * - NO_KNOWN_VULNERABILITIES: zero findings AND every required data source is READY
 * - INCONCLUSIVE            : required data not proven to be mirrored → result not trustworthy
 */
export type Verdict = 'VULNERABLE' | 'NO_KNOWN_VULNERABILITIES' | 'INCONCLUSIVE';

export interface FindingRow {
  readonly component: string;
  readonly version: string;
  readonly purl: string;
  readonly vulnId: string;
  readonly source: string;
  readonly severity: Severity;
  readonly cvssV3?: number;
  readonly aliases: readonly string[];
  readonly title?: string;
  readonly vulnerableVersions?: string;
  readonly patchedVersions?: string;
  /** DT affectedComponents ranges for this package (e.g. "< 4.17.21 [OSV]"). Displayed, never evaluated. */
  readonly affectedRanges: readonly string[];
  /** Upper bounds of those ranges = first fixed version according to the data source. */
  readonly fixedIn: readonly string[];
  /** Newest version in the package repository, as resolved by DT's repository metadata. */
  readonly latestVersion?: string;
  /** CVE IDs mentioned in the advisory's references (aliases are empty unless alias sync is on). */
  readonly referencedCves: readonly string[];
  readonly analyzer?: string;
  readonly attributedOn?: string;
  readonly references: readonly string[];
  readonly analysisState?: string;
  readonly suppressed: boolean;
}

export interface FindingsReport {
  readonly generatedAt: string;
  readonly project: { readonly uuid: string; readonly name: string; readonly version: string };
  readonly verdict: Verdict;
  readonly readiness: Readiness;
  readonly bySeverity: Readonly<Record<Severity, number>>;
  readonly metrics?: ProjectMetrics;
  readonly findings: readonly FindingRow[];
}

export function decideVerdict(findingCount: number, readiness: Readiness): Verdict {
  if (findingCount > 0) return 'VULNERABLE';
  return readiness.ready ? 'NO_KNOWN_VULNERABILITIES' : 'INCONCLUSIVE';
}

export const severityRank = (severity: Severity): number => Severities.indexOf(severity);

export function countBySeverity(rows: readonly Pick<FindingRow, 'severity'>[]): Record<Severity, number> {
  const counts = Object.fromEntries(Severities.map((s) => [s, 0])) as Record<Severity, number>;
  for (const { severity } of rows) counts[severity] += 1;
  return counts;
}

/** Flattens alias objects ({cveId, ghsaId, …}) into distinct identifier strings. */
export function aliasIds(aliases: readonly VulnerabilityAlias[] | undefined, self: string): string[] {
  const ids = new Set<string>();
  for (const alias of aliases ?? []) {
    for (const [key, value] of Object.entries(alias)) {
      if (typeof value === 'string' && /Id$/i.test(key) && value !== self) ids.add(value);
    }
  }
  return [...ids].sort();
}

const componentLabel = ({ group, name }: Finding['component']): string => (group ? `${group}:${name}` : name);

/**
 * Builds the report. Vulnerability details (affected/patched versions, references) come
 * from DT's own vulnerability records — the PoC never computes version ranges itself.
 */
export async function buildFindingsReport(
  client: DependencyTrackClient,
  project: { uuid: string; name: string; version: string },
  readiness: Readiness,
): Promise<FindingsReport> {
  const [findings, metrics] = await Promise.all([client.listFindings(project.uuid), client.getProjectMetrics(project.uuid)]);

  const detailKeys = [...new Set(findings.map((f) => `${f.vulnerability.source}\u0000${f.vulnerability.vulnId}`))];
  const details = new Map(
    await Promise.all(
      detailKeys.map(async (key) => {
        const [source = '', vulnId = ''] = key.split('\u0000');
        return [key, await client.getVulnerability(source, vulnId)] as const;
      }),
    ),
  );

  const rows = findings
    .map((finding): FindingRow => {
      const { component, vulnerability: v } = finding;
      const detail = details.get(`${v.source}\u0000${v.vulnId}`);
      const title = v.title ?? detail?.title;
      return {
        component: componentLabel(component),
        version: component.version ?? '',
        purl: component.purl ?? '',
        vulnId: v.vulnId,
        source: v.source,
        severity: v.severity,
        ...(v.cvssV3BaseScore !== undefined ? { cvssV3: v.cvssV3BaseScore } : {}),
        aliases: aliasIds(v.aliases ?? detail?.aliases, v.vulnId),
        ...(title ? { title } : {}),
        ...(detail?.vulnerableVersions ? { vulnerableVersions: detail.vulnerableVersions } : {}),
        ...(detail?.patchedVersions ? { patchedVersions: detail.patchedVersions } : {}),
        ...describeAffectedRanges(detail, component.purl),
        ...(component.latestVersion ? { latestVersion: component.latestVersion } : {}),
        referencedCves: cvesIn(v.references ?? detail?.references, v.vulnId),
        ...(finding.attribution?.analyzerIdentity ? { analyzer: finding.attribution.analyzerIdentity } : {}),
        ...(finding.attribution?.attributedOn ? { attributedOn: new Date(finding.attribution.attributedOn).toISOString() } : {}),
        references: extractUrls(detail?.references),
        ...(finding.analysis?.state ? { analysisState: finding.analysis.state } : {}),
        suppressed: finding.analysis?.isSuppressed ?? false,
      };
    })
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.component.localeCompare(b.component) || a.vulnId.localeCompare(b.vulnId));

  return {
    generatedAt: new Date().toISOString(),
    project,
    verdict: decideVerdict(rows.length, readiness),
    readiness,
    bySeverity: countBySeverity(rows),
    ...(metrics ? { metrics } : {}),
    findings: rows,
  };
}

/** DT stores references as Markdown text; pull out the URLs. */
export function extractUrls(markdown: string | undefined): string[] {
  return [...new Set(markdown?.match(/https?:\/\/[^\s)\]>]+/g) ?? [])];
}

/** Package identity of a PURL (no version, no qualifiers): pkg:npm/lodash@4.17.20 → pkg:npm/lodash. */
const packageOf = (purl: string): string => basePurl(purl).replace(/@[^@/]*$/, '');

type AffectedComponent = {
  readonly identity?: string;
  readonly versionType?: string;
  readonly version?: string;
  readonly versionStartIncluding?: string;
  readonly versionStartExcluding?: string;
  readonly versionEndIncluding?: string;
  readonly versionEndExcluding?: string;
  readonly affectedVersionAttributions?: readonly { readonly source?: string }[];
};

/** Renders DT's stored ranges for the finding's package. Pure formatting of DT data. */
export function describeAffectedRanges(
  detail: VulnerabilityDetail | undefined,
  purl: string | undefined,
): { affectedRanges: string[]; fixedIn: string[] } {
  if (!purl) return { affectedRanges: [], fixedIn: [] };
  const pkg = packageOf(purl);
  const entries = ((detail?.affectedComponents ?? []) as readonly AffectedComponent[]).filter(
    (a) => a.identity !== undefined && packageOf(a.identity) === pkg,
  );
  const affectedRanges = entries.map((a) => {
    const bounds = a.versionType === 'EXACT'
      ? [`= ${a.version ?? '?'}`]
      : [
          a.versionStartIncluding && `>= ${a.versionStartIncluding}`,
          a.versionStartExcluding && `> ${a.versionStartExcluding}`,
          a.versionEndIncluding && `<= ${a.versionEndIncluding}`,
          a.versionEndExcluding && `< ${a.versionEndExcluding}`,
        ].filter(Boolean);
    const sources = [...new Set((a.affectedVersionAttributions ?? []).map((s) => s.source).filter(Boolean))];
    return `${bounds.join(', ') || '*'}${sources.length ? ` [${sources.join(',')}]` : ''}`;
  });
  const fixedIn = [...new Set(entries.flatMap((a) => (a.versionEndExcluding ? [a.versionEndExcluding] : [])))];
  return { affectedRanges, fixedIn };
}

export function cvesIn(text: string | undefined, self: string): string[] {
  return [...new Set(text?.match(/CVE-\d{4}-\d{4,}/g) ?? [])].filter((id) => id !== self).sort();
}
