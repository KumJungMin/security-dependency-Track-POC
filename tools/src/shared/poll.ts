import { setTimeout as sleep } from 'node:timers/promises';

export interface PollOptions<T> {
  /** Fetches the current state. */
  readonly probe: () => Promise<T>;
  /** Returns true when polling should stop. */
  readonly isDone: (value: T) => boolean;
  readonly intervalMs: number;
  readonly timeoutMs: number;
  /** Called after every probe (for progress output / state tracking). */
  readonly onProbe?: (value: T, elapsedMs: number) => void;
  /** Injectable clock + sleep, for deterministic tests. */
  readonly now?: () => number;
  readonly wait?: (ms: number) => Promise<unknown>;
}

export type PollResult<T> =
  | { readonly outcome: 'done'; readonly value: T; readonly elapsedMs: number }
  | { readonly outcome: 'timeout'; readonly value: T; readonly elapsedMs: number };

/** Polls until `isDone` or the timeout. Never throws on timeout: callers decide what it means. */
export async function pollUntil<T>(options: PollOptions<T>): Promise<PollResult<T>> {
  const { probe, isDone, intervalMs, timeoutMs, onProbe, now = Date.now, wait = sleep } = options;
  const startedAt = now();

  for (;;) {
    const value = await probe();
    const elapsedMs = now() - startedAt;
    onProbe?.(value, elapsedMs);

    if (isDone(value)) return { outcome: 'done', value, elapsedMs };
    if (elapsedMs + intervalMs > timeoutMs) return { outcome: 'timeout', value, elapsedMs };

    await wait(intervalMs);
  }
}
