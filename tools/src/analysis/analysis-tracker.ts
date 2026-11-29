/**
 * State machine for one BOM upload (or re-analysis) as observed from the outside.
 *
 *   SUBMITTED ──► UPLOAD_ACCEPTED ──► BOM_PROCESSED ──► ANALYSIS_COMPLETED
 *        │               │                  │
 *        └───────────────┴──────────────────┴──► FAILED | TIMED_OUT
 *
 * - UPLOAD_ACCEPTED    : POST /api/v1/bom returned 200 + token (BOM stored, nothing processed yet)
 * - BOM_PROCESSED      : project.lastBomImport moved past the pre-upload value (inventory replaced)
 * - ANALYSIS_COMPLETED : event token status COMPLETED (vuln analysis + policy eval done)
 *
 * Re-analysis skips BOM_PROCESSED (UPLOAD_ACCEPTED → ANALYSIS_COMPLETED is legal for it).
 */
export const Phase = {
  SUBMITTED: 'SUBMITTED',
  UPLOAD_ACCEPTED: 'UPLOAD_ACCEPTED',
  BOM_PROCESSED: 'BOM_PROCESSED',
  ANALYSIS_COMPLETED: 'ANALYSIS_COMPLETED',
  FAILED: 'FAILED',
  TIMED_OUT: 'TIMED_OUT',
} as const;
export type Phase = (typeof Phase)[keyof typeof Phase];

const TERMINAL: ReadonlySet<Phase> = new Set([Phase.ANALYSIS_COMPLETED, Phase.FAILED, Phase.TIMED_OUT]);

const TRANSITIONS: Readonly<Record<Phase, readonly Phase[]>> = {
  SUBMITTED: [Phase.UPLOAD_ACCEPTED, Phase.FAILED],
  UPLOAD_ACCEPTED: [Phase.BOM_PROCESSED, Phase.ANALYSIS_COMPLETED, Phase.FAILED, Phase.TIMED_OUT],
  BOM_PROCESSED: [Phase.ANALYSIS_COMPLETED, Phase.FAILED, Phase.TIMED_OUT],
  ANALYSIS_COMPLETED: [],
  FAILED: [],
  TIMED_OUT: [],
};

export interface PhaseEvent {
  readonly phase: Phase;
  readonly at: string;
  readonly detail?: string;
}

export class AnalysisTracker {
  #phase: Phase = Phase.SUBMITTED;
  readonly #timeline: PhaseEvent[];
  readonly #now: () => Date;

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
    this.#timeline = [{ phase: Phase.SUBMITTED, at: now().toISOString() }];
  }

  get phase(): Phase {
    return this.#phase;
  }

  get isTerminal(): boolean {
    return TERMINAL.has(this.#phase);
  }

  get timeline(): readonly PhaseEvent[] {
    return this.#timeline;
  }

  has(phase: Phase): boolean {
    return this.#timeline.some((event) => event.phase === phase);
  }

  /** Moves to `next`. Re-entering the current phase is a no-op; illegal jumps throw. */
  advance(next: Phase, detail?: string): void {
    if (next === this.#phase) return;
    if (!TRANSITIONS[this.#phase].includes(next)) {
      throw new Error(`Illegal analysis state transition ${this.#phase} → ${next}`);
    }
    this.#phase = next;
    this.#timeline.push({ phase: next, at: this.#now().toISOString(), ...(detail ? { detail } : {}) });
  }
}
