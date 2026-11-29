import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CdxBom } from '../src/sbom/cyclonedx.ts';
import { basePurl, inspectBom, missingPurls } from '../src/sbom/inspect.ts';
import { loadConfig } from '../src/config.ts';
import { ConfigError } from '../src/shared/errors.ts';

// Shape of a cyclonedx-npm BOM: nested component for node_modules/mkdirp/node_modules/minimist.
const bom: CdxBom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.6',
  metadata: { component: { 'bom-ref': 'app', type: 'application', name: 'app', version: '1.0.0' } },
  components: [
    { 'bom-ref': 'lodash', type: 'library', name: 'lodash', version: '4.17.20', purl: 'pkg:npm/lodash@4.17.20' },
    { 'bom-ref': 'minimist', type: 'library', name: 'minimist', version: '1.2.5', purl: 'pkg:npm/minimist@1.2.5' },
    {
      'bom-ref': 'mkdirp', type: 'library', name: 'mkdirp', version: '0.5.1', purl: 'pkg:npm/mkdirp@0.5.1',
      components: [{ 'bom-ref': 'mkdirp|minimist', type: 'library', name: 'minimist', version: '0.0.8', purl: 'pkg:npm/minimist@0.0.8' }],
    },
    {
      'bom-ref': 'semver', type: 'library', name: 'semver', version: '5.3.0', purl: 'pkg:npm/semver@5.3.0', scope: 'optional',
      properties: [{ name: 'cdx:npm:package:development', value: 'true' }],
    },
  ],
  dependencies: [
    { ref: 'app', dependsOn: ['lodash', 'minimist', 'mkdirp', 'semver'] },
    { ref: 'mkdirp', dependsOn: ['mkdirp|minimist'] },
    { ref: 'lodash' }, { ref: 'minimist' }, { ref: 'semver' }, { ref: 'mkdirp|minimist' },
  ],
};

describe('inspectBom', () => {
  const insight = inspectBom(bom);
  const byRef = new Map(insight.components.map((c) => [c.bomRef, c]));

  it('derives direct vs transitive from the dependency graph (incl. nested components)', () => {
    assert.deepEqual(insight.counts, {
      components: 5, direct: 4, transitive: 1, unreachable: 0, withoutPurl: 0, byScope: { '(none)': 4, optional: 1 },
    });
    assert.deepEqual(byRef.get('mkdirp|minimist')?.path, ['app@1.0.0', 'mkdirp@0.5.1', 'minimist@0.0.8']);
  });

  it('detects multiple versions of the same package', () => {
    assert.deepEqual(insight.multipleVersions, [{ coordinates: 'minimist', versions: ['0.0.8', '1.2.5'] }]);
  });

  it('keeps npm dev markers as properties', () => {
    assert.equal(byRef.get('semver')?.properties['cdx:npm:package:development'], 'true');
  });

  it('reports structural problems', () => {
    const broken = inspectBom({ bomFormat: 'CycloneDX', specVersion: '1.6', components: [] });
    assert.ok(broken.problems.some((p) => p.includes('metadata.component missing')));
  });
});

describe('PURL helpers', () => {
  it('compares PURLs without qualifiers', () => {
    assert.equal(basePurl('pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1?type=jar'), 'pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1');
    assert.deepEqual(missingPurls(inspectBom(bom), ['pkg:npm/lodash@4.17.20', 'pkg:npm/lodash@9.9.9']), ['pkg:npm/lodash@9.9.9']);
  });
});

describe('loadConfig', () => {
  it('requires the API key and never falls back silently', () => {
    assert.throws(() => loadConfig({ DTRACK_API_URL: 'http://localhost:8080' }), ConfigError);
  });

  it('parses timing and data-source settings', () => {
    const config = loadConfig({ DTRACK_API_URL: 'http://localhost:8080', DTRACK_API_KEY: 'k', DTRACK_POLL_TIMEOUT_SECONDS: '30', DTRACK_REQUIRED_DATASOURCES: 'OSV, github' });
    assert.equal(config.pollTimeoutMs, 30_000);
    assert.deepEqual(config.requiredDataSources, ['osv', 'github']);
  });
});
