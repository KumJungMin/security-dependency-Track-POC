import { reanalyzeAndWait, uploadAndWait, type AnalysisRun } from '../analysis/analysis-workflow.ts';
import { Phase } from '../analysis/analysis-tracker.ts';
import { compareReports } from '../analysis/compare.ts';
import { assessDataSources } from '../analysis/data-source-readiness.ts';
import { buildFindingsReport, type FindingsReport } from '../analysis/findings-report.ts';
import { loadConfig, type DtrackConfig } from '../config.ts';
import { DependencyTrackClient } from '../dtrack/client.ts';
import { renderComparison, renderFindings, renderReadiness } from '../report/markdown.ts';
import { ConfigError, InconclusiveError, ProcessingError } from '../shared/errors.ts';
import { readJson, writeJson, writeText } from '../shared/files.ts';
import { log } from '../shared/logger.ts';
import { parseFlags, requireFlag, type Command } from './command.ts';
import { applyGate, parseSeverity } from './gate.ts';

interface Context {
  readonly config: DtrackConfig;
  readonly client: DependencyTrackClient;
}

async function connect(): Promise<Context> {
  const config = loadConfig();
  const client = new DependencyTrackClient(config.apiUrl, config.apiKey);
  const { version } = await client.getVersion();
  log.info(`Connected to Dependency-Track ${version} at ${config.apiUrl.origin}`);
  return { config, client };
}

const projectFlags = {
  'project-name': { type: 'string' },
  'project-version': { type: 'string' },
} as const;

const reportFlags = {
  out: { type: 'string' },
  markdown: { type: 'string' },
  'fail-on': { type: 'string' },
  'allow-inconclusive': { type: 'boolean', default: false },
} as const;

async function resolveProject(client: DependencyTrackClient, name: string, version: string) {
  const project = await client.lookupProject(name, version);
  if (!project) throw new ConfigError(`Project ${name}@${version} not found in Dependency-Track`);
  return project;
}

/** Shared tail of upload / findings / reanalyze: build report, persist evidence, apply gate. */
async function reportAndGate(
  { config, client }: Context,
  project: { uuid: string; name: string; version?: string },
  flags: { out?: string | undefined; markdown?: string | undefined; 'fail-on'?: string | undefined; 'allow-inconclusive'?: boolean | undefined },
  run?: AnalysisRun,
): Promise<FindingsReport> {
  const readiness = await assessDataSources(client, config.requiredDataSources);
  const report = await buildFindingsReport(client, { uuid: project.uuid, name: project.name, version: project.version ?? '' }, readiness);

  const evidence = run ? { run, report } : { report };
  if (flags.out) await writeJson(flags.out, evidence);
  if (flags.markdown) await writeText(flags.markdown, renderFindings(report, run));
  process.stdout.write(`${JSON.stringify({ project: report.project, verdict: report.verdict, bySeverity: report.bySeverity, phase: run?.phase })}\n`);

  applyGate(report, { failOn: parseSeverity(flags['fail-on']), allowInconclusive: flags['allow-inconclusive'] ?? false });
  return report;
}

function assertCompleted(run: AnalysisRun): void {
  if (run.phase === Phase.ANALYSIS_COMPLETED) return;
  throw new ProcessingError(
    `${run.kind} ended in ${run.phase} (token ${run.token}). Timeline: ${run.timeline.map((e) => e.phase).join(' → ')}. ` +
      'Check: docker compose logs apiserver',
  );
}

// ---------------------------------------------------------------------------------------

const uploadUsage =
  'upload --bom <bom.json> --project-name <name> --project-version <version> [--tags a,b] [--latest] [--no-auto-create] ' +
  '[--out <evidence.json>] [--markdown <report.md>] [--fail-on <SEVERITY>] [--allow-inconclusive]';

export const uploadCommand: Command = {
  name: 'upload',
  summary: 'Upload an SBOM, wait for BOM processing + analysis, report findings',
  usage: uploadUsage,
  async run(argv) {
    const { values } = parseFlags(
      argv,
      {
        bom: { type: 'string' },
        ...projectFlags,
        tags: { type: 'string' },
        latest: { type: 'boolean', default: false },
        'no-auto-create': { type: 'boolean', default: false },
        ...reportFlags,
      },
      uploadUsage,
    );
    const ctx = await connect();
    const run = await uploadAndWait(
      ctx.client,
      {
        bomPath: requireFlag(values.bom, 'bom', uploadUsage),
        projectName: requireFlag(values['project-name'], 'project-name', uploadUsage),
        projectVersion: requireFlag(values['project-version'], 'project-version', uploadUsage),
        autoCreate: !values['no-auto-create'],
        ...(values.latest ? { isLatest: true } : {}),
        ...(values.tags ? { tags: values.tags.split(',').map((t) => t.trim()).filter(Boolean) } : {}),
      },
      ctx.config,
    );
    if (values.out) await writeJson(values.out, { run });
    assertCompleted(run);
    await reportAndGate(ctx, run.project, values, run);
  },
};

const findingsUsage =
  'findings --project-name <name> --project-version <version> [--out <report.json>] [--markdown <report.md>] [--fail-on <SEVERITY>] [--allow-inconclusive]';

export const findingsCommand: Command = {
  name: 'findings',
  summary: 'Fetch the current findings of a project (no upload)',
  usage: findingsUsage,
  async run(argv) {
    const { values } = parseFlags(argv, { ...projectFlags, ...reportFlags }, findingsUsage);
    const ctx = await connect();
    const project = await resolveProject(
      ctx.client,
      requireFlag(values['project-name'], 'project-name', findingsUsage),
      requireFlag(values['project-version'], 'project-version', findingsUsage),
    );
    await reportAndGate(ctx, project, values);
  },
};

const reanalyzeUsage = 'reanalyze --project-name <name> --project-version <version> [--out <evidence.json>] [--markdown <report.md>] [--allow-inconclusive]';

export const reanalyzeCommand: Command = {
  name: 'reanalyze',
  summary: 'Re-run vulnerability analysis on the existing inventory (no new BOM)',
  usage: reanalyzeUsage,
  async run(argv) {
    const { values } = parseFlags(argv, { ...projectFlags, ...reportFlags }, reanalyzeUsage);
    const ctx = await connect();
    const project = await resolveProject(
      ctx.client,
      requireFlag(values['project-name'], 'project-name', reanalyzeUsage),
      requireFlag(values['project-version'], 'project-version', reanalyzeUsage),
    );
    const run = await reanalyzeAndWait(ctx.client, project.uuid, ctx.config);
    if (values.out) await writeJson(values.out, { run });
    assertCompleted(run);
    await reportAndGate(ctx, run.project, values, run);
  },
};

const dataSourcesUsage = 'datasources [--out <status.json>] [--markdown <status.md>] [--require-ready]';

export const dataSourcesCommand: Command = {
  name: 'datasources',
  summary: 'Show mirror status of the required vulnerability data sources',
  usage: dataSourcesUsage,
  async run(argv) {
    const { values } = parseFlags(
      argv,
      { out: { type: 'string' }, markdown: { type: 'string' }, 'require-ready': { type: 'boolean', default: false } },
      dataSourcesUsage,
    );
    const { config, client } = await connect();
    const readiness = await assessDataSources(client, config.requiredDataSources);
    if (values.out) await writeJson(values.out, { checkedAt: new Date().toISOString(), ...readiness });
    if (values.markdown) await writeText(values.markdown, `# 취약점 데이터 소스 상태\n\n${renderReadiness(readiness)}`);
    process.stdout.write(`${JSON.stringify(readiness)}\n`);
    for (const s of readiness.sources) (s.state === 'READY' ? log.ok : log.warn)(`${s.name}: ${s.state}${s.note ? ` — ${s.note}` : ''}`);
    if (values['require-ready'] && !readiness.ready) throw new InconclusiveError('Required data sources are not READY yet.');
  },
};

const compareUsage = 'compare --before <findings.json> --after <findings.json> [--out <comparison.json>] [--markdown <comparison.md>]';

export const compareCommand: Command = {
  name: 'compare',
  summary: 'Compare two findings reports (before/after a library upgrade)',
  usage: compareUsage,
  async run(argv) {
    const { values } = parseFlags(
      argv,
      { before: { type: 'string' }, after: { type: 'string' }, out: { type: 'string' }, markdown: { type: 'string' } },
      compareUsage,
    );
    const load = async (path: string) => (await readJson<{ report: FindingsReport }>(path)).data.report;
    const comparison = compareReports(
      await load(requireFlag(values.before, 'before', compareUsage)),
      await load(requireFlag(values.after, 'after', compareUsage)),
    );
    if (values.out) await writeJson(values.out, comparison);
    if (values.markdown) await writeText(values.markdown, renderComparison(comparison));
    process.stdout.write(`${JSON.stringify({ resolved: comparison.resolved.length, remaining: comparison.remaining.length, introduced: comparison.introduced.length })}\n`);
    log.ok(`resolved=${comparison.resolved.length} remaining=${comparison.remaining.length} introduced=${comparison.introduced.length}`);
  },
};
