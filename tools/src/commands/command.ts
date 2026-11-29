import { parseArgs, type ParseArgsConfig } from 'node:util';
import { ConfigError } from '../shared/errors.ts';

/** Command pattern: each CLI sub-command is a self-describing object the dispatcher can run. */
export interface Command {
  readonly name: string;
  readonly summary: string;
  readonly usage: string;
  run(argv: readonly string[]): Promise<void>;
}

type Options = NonNullable<ParseArgsConfig['options']>;

/** Strict flag parsing; unknown flags are a usage error (exit 2), never silently ignored. */
export function parseFlags<const O extends Options>(argv: readonly string[], options: O, usage: string) {
  try {
    return parseArgs({ args: [...argv], options, strict: true, allowPositionals: true });
  } catch (cause) {
    throw new ConfigError(`${(cause as Error).message}\nUsage: ${usage}`, { cause });
  }
}

export function requireFlag(value: string | undefined, flag: string, usage: string): string {
  if (!value) throw new ConfigError(`Missing required flag --${flag}\nUsage: ${usage}`);
  return value;
}
