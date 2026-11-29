/**
 * Process exit codes. Kept in sync with scripts/lib/common.sh so that a CI system
 * (Jenkins) can branch on *why* a stage failed, not only *that* it failed.
 */
export const ExitCode = {
  OK: 0,
  UNEXPECTED: 1,
  CONFIG: 2,
  SERVICE_UNAVAILABLE: 3,
  AUTH: 4,
  REJECTED: 5,
  PROCESSING: 6,
  INCONCLUSIVE: 7,
  GATE_FAILED: 8,
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];
