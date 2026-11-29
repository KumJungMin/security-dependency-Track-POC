import { ExitCode } from './exit-codes.ts';

/** Base class: every expected failure carries the exit code the CLI should return. */
export class PocError extends Error {
  readonly exitCode: ExitCode;

  constructor(message: string, exitCode: ExitCode, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
    this.exitCode = exitCode;
  }
}

export class ConfigError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.CONFIG, options);
  }
}

export class ServiceUnavailableError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.SERVICE_UNAVAILABLE, options);
  }
}

export class AuthError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.AUTH, options);
  }
}

/** The server (or local schema validation) refused the input. */
export class RejectedError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.REJECTED, options);
  }
}

export class ProcessingError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.PROCESSING, options);
  }
}

/** Analysis finished, but the result cannot be trusted (e.g. vuln data not mirrored yet). */
export class InconclusiveError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.INCONCLUSIVE, options);
  }
}

export class GateFailedError extends PocError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, ExitCode.GATE_FAILED, options);
  }
}

/** Non-2xx HTTP response that is not mapped to a more specific error. */
export class HttpError extends PocError {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message, ExitCode.UNEXPECTED);
    this.status = status;
  }
}
