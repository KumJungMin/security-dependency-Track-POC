#!/usr/bin/env node
import type { Command } from './commands/command.ts';
import { compareCommand, dataSourcesCommand, findingsCommand, reanalyzeCommand, uploadCommand } from './commands/dtrack-commands.ts';
import { validateCommand } from './commands/validate.ts';
import { PocError } from './shared/errors.ts';
import { ExitCode } from './shared/exit-codes.ts';
import { log } from './shared/logger.ts';

const commands: ReadonlyMap<string, Command> = new Map(
  [validateCommand, uploadCommand, findingsCommand, reanalyzeCommand, dataSourcesCommand, compareCommand].map((c) => [c.name, c]),
);

function help(): string {
  const width = Math.max(...[...commands.keys()].map((n) => n.length));
  return [
    'Usage: node tools/src/cli.ts <command> [flags]',
    '',
    ...[...commands.values()].map((c) => `  ${c.name.padEnd(width)}  ${c.summary}\n  ${' '.repeat(width)}  ${c.usage}`),
    '',
    'Configuration via environment: DTRACK_API_URL, DTRACK_API_KEY, DTRACK_POLL_*, DTRACK_REQUIRED_DATASOURCES',
  ].join('\n');
}

async function main(argv: readonly string[]): Promise<ExitCode> {
  const [name, ...rest] = argv;
  if (!name || name === '--help' || name === '-h') {
    process.stderr.write(`${help()}\n`);
    return name ? ExitCode.OK : ExitCode.CONFIG;
  }

  const command = commands.get(name);
  if (!command) {
    log.error(`Unknown command "${name}"\n\n${help()}`);
    return ExitCode.CONFIG;
  }

  try {
    await command.run(rest);
    return ExitCode.OK;
  } catch (error) {
    if (error instanceof PocError) {
      log.error(error.message);
      return error.exitCode;
    }
    log.error(`Unexpected error: ${(error as Error)?.stack ?? String(error)}`);
    return ExitCode.UNEXPECTED;
  }
}

process.exitCode = await main(process.argv.slice(2));
