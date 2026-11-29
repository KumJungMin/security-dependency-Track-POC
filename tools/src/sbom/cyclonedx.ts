/** Minimal structural types for a CycloneDX JSON BOM (only fields the PoC inspects). */

export interface CdxProperty {
  readonly name: string;
  readonly value?: string;
}

export interface CdxComponent {
  readonly 'bom-ref'?: string;
  readonly type: string;
  readonly group?: string;
  readonly name: string;
  readonly version?: string;
  readonly purl?: string;
  readonly scope?: 'required' | 'optional' | 'excluded';
  readonly properties?: readonly CdxProperty[];
  /** cyclonedx-npm nests components to mirror node_modules nesting (unless --flatten-components). */
  readonly components?: readonly CdxComponent[];
}

export interface CdxDependency {
  readonly ref: string;
  readonly dependsOn?: readonly string[];
}

export interface CdxBom {
  readonly bomFormat: string;
  readonly specVersion: string;
  readonly serialNumber?: string;
  readonly version?: number;
  readonly metadata?: {
    readonly timestamp?: string;
    readonly tools?: unknown;
    readonly component?: CdxComponent;
  };
  readonly components?: readonly CdxComponent[];
  readonly dependencies?: readonly CdxDependency[];
}
