import { severityRank, type FindingsReport } from '../analysis/findings-report.ts';
import { Severities, type Severity } from '../dtrack/types.ts';
import { ConfigError, GateFailedError, InconclusiveError } from '../shared/errors.ts';
import { log } from '../shared/logger.ts';

export interface GateOptions {
  /** Fail (exit 8) if any unsuppressed finding is at or above this severity. */
  readonly failOn?: Severity | undefined;
  /** Accept INCONCLUSIVE instead of exiting 7. */
  readonly allowInconclusive: boolean;
}

export function parseSeverity(raw: string | undefined): Severity | undefined {
  if (raw === undefined) return undefined;
  const upper = raw.toUpperCase();
  const match = Severities.find((s) => s === upper);
  if (!match) throw new ConfigError(`--fail-on must be one of ${Severities.join(', ')}, got "${raw}"`);
  return match;
}

/** Turns a report into the process outcome. Called after evidence files are written. */
export function applyGate(report: FindingsReport, { failOn, allowInconclusive }: GateOptions): void {
  const label = `${report.project.name}@${report.project.version}`;
  const counts = Severities.map((s) => `${s}=${report.bySeverity[s]}`).join(' ');

  if (!report.readiness.ready) {
    const notReady = report.readiness.sources.filter((s) => s.state !== 'READY').map((s) => `${s.name}:${s.state}`);
    const message = `${label}: vulnerability data sources not proven ready (${notReady.join(', ')}). ${report.findings.length} finding(s) — result may be incomplete.`;
    if (!allowInconclusive) throw new InconclusiveError(message);
    log.warn(message);
  }

  log.ok(`${label}: verdict=${report.verdict} findings=${report.findings.length} (${counts})`);

  if (failOn) {
    const blocking = report.findings.filter((f) => !f.suppressed && severityRank(f.severity) <= severityRank(failOn));
    if (blocking.length > 0) {
      throw new GateFailedError(`${label}: ${blocking.length} unsuppressed finding(s) at or above ${failOn}`);
    }
    log.ok(`Gate passed: no unsuppressed finding at or above ${failOn}`);
  }
}
