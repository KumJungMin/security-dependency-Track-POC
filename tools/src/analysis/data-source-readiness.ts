import type { DependencyTrackClient } from '../dtrack/client.ts';
import type { MirrorRun } from '../dtrack/types.ts';
import { AuthError } from '../shared/errors.ts';

/**
 * Readiness of a mirrored vulnerability data source (NVD / GitHub / OSV).
 *
 * Only `READY` proves that the source's data is in the local DB. The v5 API exposes only
 * the *latest* mirror run, so while a re-mirror is RUNNING we cannot prove that an earlier
 * run completed → treated as not ready (strict, never optimistic).
 */
export type DataSourceState = 'READY' | 'MIRRORING' | 'FAILED' | 'NEVER_MIRRORED' | 'UNKNOWN';

export interface DataSourceStatus {
  readonly name: string;
  readonly state: DataSourceState;
  readonly lastRun?: MirrorRun;
  readonly note?: string;
}

export interface Readiness {
  readonly ready: boolean;
  readonly sources: readonly DataSourceStatus[];
}

export function classifyMirrorRun(run: MirrorRun | undefined): DataSourceState {
  switch (run?.status) {
    case undefined:
      return 'NEVER_MIRRORED';
    case 'COMPLETED':
      return 'READY';
    case 'FAILED':
      return 'FAILED';
    case 'PENDING':
    case 'RUNNING':
      return 'MIRRORING';
  }
}

export async function assessDataSources(client: DependencyTrackClient, names: readonly string[]): Promise<Readiness> {
  const sources = await Promise.all(
    names.map(async (name): Promise<DataSourceStatus> => {
      try {
        const lastRun = await client.getLatestMirrorRun(name);
        const state = classifyMirrorRun(lastRun);
        return {
          name,
          state,
          ...(lastRun ? { lastRun } : {}),
          ...(state === 'NEVER_MIRRORED' ? { note: 'No mirror run. Enable the source and press "Mirror now" (DT UI: Administration → Vulnerability Sources).' } : {}),
          ...(lastRun?.failure_reason ? { note: lastRun.failure_reason } : {}),
        };
      } catch (error) {
        if (!(error instanceof AuthError)) throw error;
        return { name, state: 'UNKNOWN', note: 'API key lacks SYSTEM_CONFIGURATION_READ; mirror state cannot be verified.' };
      }
    }),
  );
  return { ready: sources.length > 0 && sources.every((s) => s.state === 'READY'), sources };
}
