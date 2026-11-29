/**
 * Subset of the Dependency-Track v5 REST API models used by the PoC.
 * Source of truth: docs/reference/api/openapi-v1.yaml and openapi-v2.yaml of
 * https://github.com/DependencyTrack/docs (v5.2.x). Only consumed fields are typed.
 */

export const Severities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO', 'UNASSIGNED'] as const;
export type Severity = (typeof Severities)[number];

/** POST /api/v1/bom */
export interface BomUploadResponse {
  readonly token: string;
  readonly projectUuid?: string;
}

/** GET /api/v1/event/token/{token} — covers BOM import + vuln analysis + policy eval. */
export type EventStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export interface EventTokenResponse {
  readonly processing: boolean;
  readonly status?: EventStatus | null;
}

export interface Project {
  readonly uuid: string;
  readonly name: string;
  readonly version?: string;
  /** Epoch millis of the last successful BOM import. */
  readonly lastBomImport?: number;
  readonly lastBomImportFormat?: string;
  readonly isLatest?: boolean;
  readonly active?: boolean;
  readonly tags?: readonly { readonly name: string }[];
}

/** GET /api/v1/metrics/project/{uuid}/current */
export interface ProjectMetrics {
  readonly critical: number;
  readonly high: number;
  readonly medium: number;
  readonly low: number;
  readonly unassigned: number;
  readonly vulnerabilities: number;
  readonly vulnerableComponents: number;
  readonly components: number;
  readonly findingsTotal?: number;
  readonly findingsAudited?: number;
  readonly suppressed?: number;
  readonly inheritedRiskScore?: number;
  readonly firstOccurrence?: number;
  readonly lastOccurrence?: number;
}

/** Alias shape differs across versions; keep it open (cveId, ghsaId, osvId, …). */
export type VulnerabilityAlias = Readonly<Record<string, string | number | undefined>>;

/** One element of GET /api/v1/finding/project/{uuid}. */
export interface Finding {
  readonly component: {
    readonly uuid: string;
    readonly name: string;
    readonly group?: string;
    readonly version?: string;
    readonly purl?: string;
    readonly project?: string;
    readonly latestVersion?: string;
  };
  readonly vulnerability: {
    readonly uuid: string;
    readonly vulnId: string;
    readonly source: string;
    readonly severity: Severity;
    readonly title?: string;
    readonly description?: string;
    readonly recommendation?: string;
    readonly cvssV3BaseScore?: number;
    readonly cvssV3Vector?: string;
    readonly cvssV4Score?: number;
    readonly cvssV4Vector?: string;
    readonly epssScore?: number;
    readonly aliases?: readonly VulnerabilityAlias[];
    readonly cwes?: readonly { readonly cweId: number; readonly name?: string }[];
    readonly published?: number;
    readonly references?: string;
  };
  readonly analysis?: {
    readonly state?: string;
    readonly isSuppressed?: boolean;
  };
  readonly attribution?: {
    readonly analyzerIdentity?: string;
    readonly attributedOn?: number;
    readonly referenceUrl?: string;
  };
  readonly matrix: string;
}

/** GET /api/v1/vulnerability/source/{source}/vuln/{vulnId} (fields used for patch info). */
export interface VulnerabilityDetail {
  readonly vulnId: string;
  readonly source: string;
  readonly severity?: Severity;
  readonly title?: string;
  readonly description?: string;
  readonly references?: string;
  readonly patchedVersions?: string;
  readonly vulnerableVersions?: string;
  readonly recommendation?: string;
  readonly aliases?: readonly VulnerabilityAlias[];
  readonly affectedComponents?: readonly Readonly<Record<string, unknown>>[];
}

/** GET /api/v2/vuln-data-sources/{name}/mirror-runs/latest */
export type MirrorRunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export interface MirrorRun {
  readonly status: MirrorRunStatus;
  readonly started_at?: number;
  readonly completed_at?: number;
  readonly failure_reason?: string;
}

export interface BomUploadRequest {
  readonly bomPath: string;
  readonly projectName: string;
  readonly projectVersion: string;
  readonly autoCreate: boolean;
  readonly isLatest?: boolean;
  readonly tags?: readonly string[];
}
