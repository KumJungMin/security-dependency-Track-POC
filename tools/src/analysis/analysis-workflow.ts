import type { DtrackConfig } from '../config.ts';
import type { DependencyTrackClient } from '../dtrack/client.ts';
import type { BomUploadRequest, EventTokenResponse, Project } from '../dtrack/types.ts';
import { ProcessingError } from '../shared/errors.ts';
import { log } from '../shared/logger.ts';
import { pollUntil } from '../shared/poll.ts';
import { AnalysisTracker, Phase, type PhaseEvent } from './analysis-tracker.ts';

export interface AnalysisRun {
  readonly kind: 'bom-upload' | 'reanalysis';
  readonly token: string;
  readonly project: Project;
  readonly phase: Phase;
  readonly timeline: readonly PhaseEvent[];
  readonly lastTokenStatus: EventTokenResponse;
}

interface Probe {
  readonly token: EventTokenResponse;
  readonly lastBomImport?: number;
}

type WaitSettings = Pick<DtrackConfig, 'pollIntervalMs' | 'pollTimeoutMs'>;

/**
 * Upload a BOM and follow it through the three distinct states
 * UPLOAD_ACCEPTED → BOM_PROCESSED → ANALYSIS_COMPLETED.
 */
export async function uploadAndWait(
  client: DependencyTrackClient,
  request: BomUploadRequest,
  settings: WaitSettings,
): Promise<AnalysisRun> {
  const tracker = new AnalysisTracker();
  const before = await client.lookupProject(request.projectName, request.projectVersion);
  const previousImport = before?.lastBomImport ?? 0;
  log.info(
    before
      ? `Project exists (uuid=${before.uuid}, lastBomImport=${formatMillis(before.lastBomImport)}) → BOM replaces its inventory`
      : `Project ${request.projectName}@${request.projectVersion} not found → autoCreate=${request.autoCreate}`,
  );

  const { token, projectUuid } = await client.uploadBom(request);
  tracker.advance(Phase.UPLOAD_ACCEPTED, `token=${token}`);
  log.ok(`Upload accepted (token ${token})`);

  const uuid = projectUuid ?? (await client.lookupProject(request.projectName, request.projectVersion))?.uuid;
  if (!uuid) throw new ProcessingError('Upload accepted, but the project UUID could not be resolved.');

  const lastTokenStatus = await waitForToken(client, token, tracker, settings, async () => {
    const project = await client.getProject(uuid);
    if (!tracker.has(Phase.BOM_PROCESSED) && (project.lastBomImport ?? 0) > previousImport) {
      tracker.advance(Phase.BOM_PROCESSED, `lastBomImport=${formatMillis(project.lastBomImport)}`);
      log.ok('BOM processed (project inventory updated)');
    }
    return project.lastBomImport;
  });

  return finish('bom-upload', client, uuid, token, tracker, lastTokenStatus);
}

/** Trigger analysis of the *existing* inventory (Scenario C: no new build, no new BOM). */
export async function reanalyzeAndWait(
  client: DependencyTrackClient,
  projectUuid: string,
  settings: WaitSettings,
): Promise<AnalysisRun> {
  const tracker = new AnalysisTracker();
  const { token } = await client.analyzeProject(projectUuid);
  tracker.advance(Phase.UPLOAD_ACCEPTED, `re-analysis requested, token=${token}`);
  log.ok(`Re-analysis accepted (token ${token})`);

  const lastTokenStatus = await waitForToken(client, token, tracker, settings);
  return finish('reanalysis', client, projectUuid, token, tracker, lastTokenStatus);
}

async function waitForToken(
  client: DependencyTrackClient,
  token: string,
  tracker: AnalysisTracker,
  { pollIntervalMs, pollTimeoutMs }: WaitSettings,
  sideProbe?: () => Promise<number | undefined>,
): Promise<EventTokenResponse> {
  let lastLogged = '';
  const result = await pollUntil<Probe>({
    intervalMs: pollIntervalMs,
    timeoutMs: pollTimeoutMs,
    probe: async () => {
      const [tokenStatus, lastBomImport] = await Promise.all([client.getEventToken(token), sideProbe?.()]);
      return { token: tokenStatus, ...(lastBomImport !== undefined ? { lastBomImport } : {}) };
    },
    isDone: ({ token: t }) => t.status === 'COMPLETED' || t.status === 'FAILED' || (!t.processing && !t.status),
    onProbe: ({ token: t }, elapsedMs) => {
      const line = `token status=${t.status ?? 'null'} processing=${t.processing}`;
      if (line !== lastLogged) log.info(`${line} (${Math.round(elapsedMs / 1000)}s)`);
      lastLogged = line;
    },
  });

  const status = result.value.token;
  if (result.outcome === 'timeout') {
    tracker.advance(Phase.TIMED_OUT, `after ${Math.round(result.elapsedMs / 1000)}s, last status=${status.status ?? 'null'}`);
  } else if (status.status === 'COMPLETED') {
    tracker.advance(Phase.ANALYSIS_COMPLETED, `after ${Math.round(result.elapsedMs / 1000)}s`);
    log.ok('Vulnerability analysis completed');
  } else {
    // FAILED, or a token DT does not know (processing=false, status=null).
    tracker.advance(Phase.FAILED, status.status === 'FAILED' ? 'event token status FAILED' : 'unknown token (processing=false, status=null)');
  }
  return status;
}

async function finish(
  kind: AnalysisRun['kind'],
  client: DependencyTrackClient,
  uuid: string,
  token: string,
  tracker: AnalysisTracker,
  lastTokenStatus: EventTokenResponse,
): Promise<AnalysisRun> {
  const project = await client.getProject(uuid);
  if (kind === 'bom-upload' && tracker.phase === Phase.ANALYSIS_COMPLETED && !tracker.has(Phase.BOM_PROCESSED)) {
    // Should not happen: completion implies import. Recorded, not hidden.
    log.warn('Analysis reported COMPLETED but lastBomImport did not change — check apiserver logs.');
  }
  return { kind, token, project, phase: tracker.phase, timeline: tracker.timeline, lastTokenStatus };
}

const formatMillis = (millis: number | undefined): string => (millis ? new Date(millis).toISOString() : 'never');
