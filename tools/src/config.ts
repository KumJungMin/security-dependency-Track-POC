import { ConfigError } from './shared/errors.ts';

export interface DtrackConfig {
  readonly apiUrl: URL;
  readonly apiKey: string;
  readonly pollIntervalMs: number;
  readonly pollTimeoutMs: number;
  /** Mirrored data sources that must be READY before "0 findings" means anything. */
  readonly requiredDataSources: readonly string[];
}

type Env = Readonly<Record<string, string | undefined>>;

const positiveSeconds = (env: Env, name: string, fallback: number): number => {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback * 1000;
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds <= 0) throw new ConfigError(`${name} must be a positive number of seconds, got "${raw}"`);
  return seconds * 1000;
};

/**
 * Reads configuration from the environment only (12-factor). Secrets are never
 * accepted as CLI flags so they cannot leak into shell history or `ps` output.
 */
export function loadConfig(env: Env = process.env): DtrackConfig {
  const rawUrl = env['DTRACK_API_URL'];
  if (!rawUrl) throw new ConfigError('DTRACK_API_URL is not set (e.g. http://localhost:8080). See .env.example.');

  let apiUrl: URL;
  try {
    apiUrl = new URL(rawUrl);
  } catch (cause) {
    throw new ConfigError(`DTRACK_API_URL is not a valid URL: "${rawUrl}"`, { cause });
  }

  const apiKey = env['DTRACK_API_KEY']?.trim();
  if (!apiKey) {
    throw new ConfigError(
      'DTRACK_API_KEY is not set. Create a service-account API key (DT UI: Administration → Access Management) and put it in .env or the CI credential store.',
    );
  }

  return {
    apiUrl,
    apiKey,
    pollIntervalMs: positiveSeconds(env, 'DTRACK_POLL_INTERVAL_SECONDS', 5),
    pollTimeoutMs: positiveSeconds(env, 'DTRACK_POLL_TIMEOUT_SECONDS', 600),
    requiredDataSources: (env['DTRACK_REQUIRED_DATASOURCES'] ?? 'osv,github')
      .split(',')
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean),
  };
}
