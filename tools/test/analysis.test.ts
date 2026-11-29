import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AnalysisTracker, Phase } from '../src/analysis/analysis-tracker.ts';
import { compareReports } from '../src/analysis/compare.ts';
import { classifyMirrorRun, type Readiness } from '../src/analysis/data-source-readiness.ts';
import { aliasIds, countBySeverity, cvesIn, decideVerdict, describeAffectedRanges, extractUrls, type FindingRow, type FindingsReport } from '../src/analysis/findings-report.ts';
import { applyGate } from '../src/commands/gate.ts';
import { GateFailedError, InconclusiveError } from '../src/shared/errors.ts';
import { pollUntil } from '../src/shared/poll.ts';

const ready: Readiness = { ready: true, sources: [{ name: 'osv', state: 'READY' }] };
const notReady: Readiness = { ready: false, sources: [{ name: 'osv', state: 'MIRRORING' }] };

describe('AnalysisTracker', () => {
  it('walks the happy path and records a timeline', () => {
    const tracker = new AnalysisTracker();
    tracker.advance(Phase.UPLOAD_ACCEPTED, 'token=t');
    tracker.advance(Phase.BOM_PROCESSED);
    tracker.advance(Phase.ANALYSIS_COMPLETED);
    assert.equal(tracker.phase, Phase.ANALYSIS_COMPLETED);
    assert.equal(tracker.isTerminal, true);
    assert.deepEqual(tracker.timeline.map((e) => e.phase), ['SUBMITTED', 'UPLOAD_ACCEPTED', 'BOM_PROCESSED', 'ANALYSIS_COMPLETED']);
  });

  it('rejects illegal jumps and transitions out of terminal states', () => {
    const tracker = new AnalysisTracker();
    assert.throws(() => tracker.advance(Phase.BOM_PROCESSED), /Illegal/);
    tracker.advance(Phase.FAILED);
    assert.throws(() => tracker.advance(Phase.ANALYSIS_COMPLETED), /Illegal/);
  });

  it('treats re-entering the current phase as a no-op', () => {
    const tracker = new AnalysisTracker();
    tracker.advance(Phase.UPLOAD_ACCEPTED);
    tracker.advance(Phase.UPLOAD_ACCEPTED);
    assert.equal(tracker.timeline.length, 2);
  });
});

describe('pollUntil', () => {
  it('stops when done', async () => {
    let n = 0;
    const result = await pollUntil({ probe: async () => ++n, isDone: (v) => v === 3, intervalMs: 10, timeoutMs: 1000, wait: async () => {} });
    assert.deepEqual([result.outcome, result.value], ['done', 3]);
  });

  it('reports timeout instead of throwing', async () => {
    let clock = 0;
    const result = await pollUntil({
      probe: async () => 'RUNNING',
      isDone: () => false,
      intervalMs: 100,
      timeoutMs: 250,
      now: () => clock,
      wait: async (ms) => void (clock += ms),
    });
    assert.equal(result.outcome, 'timeout');
  });
});

describe('verdict / data source readiness', () => {
  it('never calls 0 findings safe unless data sources are READY', () => {
    assert.equal(decideVerdict(0, notReady), 'INCONCLUSIVE');
    assert.equal(decideVerdict(0, ready), 'NO_KNOWN_VULNERABILITIES');
    assert.equal(decideVerdict(2, notReady), 'VULNERABLE');
  });

  it('maps mirror runs strictly', () => {
    assert.equal(classifyMirrorRun(undefined), 'NEVER_MIRRORED');
    assert.equal(classifyMirrorRun({ status: 'RUNNING' }), 'MIRRORING');
    assert.equal(classifyMirrorRun({ status: 'FAILED' }), 'FAILED');
    assert.equal(classifyMirrorRun({ status: 'COMPLETED' }), 'READY');
  });
});

const row = (component: string, version: string, vulnId: string, severity: FindingRow['severity'] = 'HIGH'): FindingRow => ({
  component, version, purl: '', vulnId, source: 'GITHUB', severity, aliases: [], references: [], suppressed: false,
  affectedRanges: [], fixedIn: [], referencedCves: [],
});

const report = (version: string, findings: FindingRow[], readiness = ready): FindingsReport => ({
  generatedAt: '', project: { uuid: 'u', name: 'app', version }, verdict: decideVerdict(findings.length, readiness),
  readiness, bySeverity: countBySeverity(findings), findings,
});

describe('gate', () => {
  it('exits INCONCLUSIVE when data is not ready, unless allowed', () => {
    assert.throws(() => applyGate(report('1', [], notReady), { allowInconclusive: false }), InconclusiveError);
    assert.doesNotThrow(() => applyGate(report('1', [], notReady), { allowInconclusive: true }));
  });

  it('fails on findings at or above the threshold only', () => {
    const r = report('1', [row('lodash', '4.17.20', 'GHSA-1', 'MEDIUM')]);
    assert.doesNotThrow(() => applyGate(r, { failOn: 'HIGH', allowInconclusive: false }));
    assert.throws(() => applyGate(r, { failOn: 'MEDIUM', allowInconclusive: false }), GateFailedError);
  });
});

describe('compareReports', () => {
  it('classifies resolved / remaining / introduced by component+vuln, ignoring version', () => {
    const before = report('before', [row('lodash', '4.17.20', 'GHSA-a'), row('lodash', '4.17.20', 'GHSA-b'), row('minimist', '0.0.8', 'GHSA-c')]);
    const after = report('after', [row('lodash', '4.17.21', 'GHSA-b'), row('semver', '7.0.0', 'GHSA-d')]);
    const cmp = compareReports(before, after);
    assert.deepEqual(cmp.resolved.map((d) => d.vulnId), ['GHSA-a', 'GHSA-c']);
    assert.deepEqual(cmp.remaining.map((d) => [d.vulnId, d.beforeVersion, d.afterVersion]), [['GHSA-b', '4.17.20', '4.17.21']]);
    assert.deepEqual(cmp.introduced.map((d) => d.vulnId), ['GHSA-d']);
  });
});

describe('helpers', () => {
  it('formats DT affected ranges for the finding package only', () => {
    const detail = {
      vulnId: 'GHSA-x', source: 'GITHUB',
      affectedComponents: [
        { identity: 'pkg:npm/lodash', versionType: 'RANGE', versionEndExcluding: '4.17.21', affectedVersionAttributions: [{ source: 'OSV' }] },
        { identity: 'pkg:npm/lodash-es', versionType: 'RANGE', versionEndExcluding: '4.17.21' },
      ],
    };
    assert.deepEqual(describeAffectedRanges(detail, 'pkg:npm/lodash@4.17.20'), { affectedRanges: ['< 4.17.21 [OSV]'], fixedIn: ['4.17.21'] });
  });

  it('extracts referenced CVE ids', () => {
    assert.deepEqual(cvesIn('see https://nvd.nist.gov/vuln/detail/CVE-2021-44228 and CVE-2021-44228', 'GHSA-1'), ['CVE-2021-44228']);
  });

  it('flattens alias objects and drops the vuln itself', () => {
    assert.deepEqual(aliasIds([{ cveId: 'CVE-2021-44228', ghsaId: 'GHSA-jfh8-c2jp-5v3q' }], 'GHSA-jfh8-c2jp-5v3q'), ['CVE-2021-44228']);
  });

  it('extracts URLs from markdown references', () => {
    assert.deepEqual(extractUrls('* [https://a.example/x](https://a.example/x)\n* https://b.example/y'), ['https://a.example/x', 'https://b.example/y']);
  });
});
