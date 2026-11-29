import { Spec, Validation } from '@cyclonedx/cyclonedx-library';

export interface SchemaValidationResult {
  readonly specVersion: string;
  readonly valid: boolean;
  /** Validator used, for the evidence trail. */
  readonly validator: string;
  readonly errors?: unknown;
}

/**
 * Validates against the official CycloneDX JSON schema bundled in
 * @cyclonedx/cyclonedx-library (strict mode: no additional properties).
 */
export async function validateAgainstSchema(json: string, specVersion: string): Promise<SchemaValidationResult> {
  const version = Object.values(Spec.Version).find((v) => v === specVersion);
  if (!version) {
    return { specVersion, valid: false, validator: 'none', errors: `Unsupported specVersion "${specVersion}"` };
  }

  const validator = new Validation.JsonStrictValidator(version);
  const error = await validator.validate(json);
  return {
    specVersion,
    valid: error === null,
    validator: `@cyclonedx/cyclonedx-library JsonStrictValidator (CycloneDX ${version})`,
    ...(error ? { errors: error.details ?? error.message } : {}),
  };
}
