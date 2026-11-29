import { styleText } from 'node:util';

/**
 * Human-readable progress goes to stderr; stdout is reserved for machine-readable
 * JSON results so shell scripts can pipe it (`... | jq`).
 */
const write = (label: string, message: string): void => {
  process.stderr.write(`${label} ${message}\n`);
};

const time = (): string => new Date().toISOString().slice(11, 19);

export const log = {
  info: (message: string) => write(styleText('cyan', `[${time()}]`), message),
  ok: (message: string) => write(styleText('green', '[ OK ]'), message),
  warn: (message: string) => write(styleText('yellow', '[WARN]'), message),
  error: (message: string) => write(styleText('red', '[FAIL]'), message),
};
