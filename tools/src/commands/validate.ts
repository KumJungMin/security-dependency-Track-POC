import { inspectBom, missingPurls } from '../sbom/inspect.ts';
import type { CdxBom } from '../sbom/cyclonedx.ts';
import { validateAgainstSchema } from '../sbom/schema-validator.ts';
import { renderBomInsight } from '../report/markdown.ts';
import { RejectedError } from '../shared/errors.ts';
import { readJson, writeJson, writeText } from '../shared/files.ts';
import { log } from '../shared/logger.ts';
import { parseFlags, type Command } from './command.ts';

const usage = 'validate <bom.json> [--expect-purl <purl>]... [--out <report.json>] [--markdown <report.md>]';

export const validateCommand: Command = {
  name: 'validate',
  summary: 'Validate a CycloneDX JSON SBOM (official schema + dependency-graph inspection)',
  usage,
  async run(argv) {
    const { values, positionals } = parseFlags(
      argv,
      {
        'expect-purl': { type: 'string', multiple: true },
        out: { type: 'string' },
        markdown: { type: 'string' },
      },
      usage,
    );
    const file = positionals[0];
    if (!file) throw new RejectedError(`Missing <bom.json>\nUsage: ${usage}`);

    const { text, data: bom } = await readJson<CdxBom>(file);
    const schema = await validateAgainstSchema(text, bom.specVersion);
    const insight = inspectBom(bom);
    const missing = missingPurls(insight, values['expect-purl'] ?? []);
    const result = { file, schema, missingExpectedPurls: missing, ...insight };

    if (values.out) await writeJson(values.out, result);
    if (values.markdown) await writeText(values.markdown, renderBomInsight(file, insight, schema, missing));
    process.stdout.write(`${JSON.stringify({ file, valid: schema.valid, specVersion: bom.specVersion, counts: insight.counts, multipleVersions: insight.multipleVersions })}\n`);

    const failures = [
      ...(schema.valid ? [] : [`schema invalid: ${JSON.stringify(schema.errors).slice(0, 800)}`]),
      ...missing.map((p) => `expected PURL not found: ${p}`),
      ...insight.problems,
    ];
    if (failures.length) throw new RejectedError(`${file}:\n  - ${failures.join('\n  - ')}`);

    const { direct, transitive, components } = insight.counts;
    log.ok(`${file}: CycloneDX ${bom.specVersion} schema-valid; ${components} components (direct=${direct}, transitive=${transitive})`);
  },
};
