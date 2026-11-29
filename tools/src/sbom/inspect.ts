import type { CdxBom, CdxComponent } from './cyclonedx.ts';

/**
 * Pure analysis of a CycloneDX BOM.
 *
 * Direct vs. transitive is derived ONLY from the dependency graph rooted at
 * metadata.component — never from `scope` (scope says required/optional/excluded at
 * runtime, not where in the tree a component sits).
 */

export type Relationship = 'direct' | 'transitive' | 'unreachable';

export interface ComponentInsight {
  readonly bomRef: string;
  readonly coordinates: string;
  readonly version: string;
  readonly purl?: string;
  readonly scope?: string;
  readonly relationship: Relationship;
  /** Shortest path from the root, e.g. ["poc-javascript-app@1.0.0", "mkdirp@0.5.1", "minimist@0.0.8"]. */
  readonly path: readonly string[];
  /** Selected CycloneDX properties, e.g. cdx:npm:package:development=true. */
  readonly properties: Readonly<Record<string, string>>;
}

export interface BomInsight {
  readonly bomFormat: string;
  readonly specVersion: string;
  readonly serialNumber?: string;
  readonly root?: { readonly bomRef?: string; readonly coordinates: string; readonly version?: string; readonly purl?: string };
  readonly counts: {
    readonly components: number;
    readonly direct: number;
    readonly transitive: number;
    readonly unreachable: number;
    readonly withoutPurl: number;
    readonly byScope: Readonly<Record<string, number>>;
  };
  readonly multipleVersions: readonly { readonly coordinates: string; readonly versions: readonly string[] }[];
  readonly components: readonly ComponentInsight[];
  readonly problems: readonly string[];
}

const INTERESTING_PROPERTIES = /^cdx:(npm|maven):|^cdx:reproducible/;

export const coordinatesOf = (c: Pick<CdxComponent, 'group' | 'name'>): string => (c.group ? `${c.group}:${c.name}` : c.name);

const label = (c: CdxComponent): string => `${coordinatesOf(c)}@${c.version ?? '?'}`;

/** Recursively flattens nested components (cyclonedx-npm mirrors node_modules nesting). */
export function flattenComponents(components: readonly CdxComponent[] = []): CdxComponent[] {
  return components.flatMap((c) => [c, ...flattenComponents(c.components)]);
}

/** PURL without qualifiers/subpath, for comparisons like pkg:maven/a/b@1 vs pkg:maven/a/b@1?type=jar. */
export const basePurl = (purl: string): string => decodeURIComponent(purl.split(/[?#]/, 1)[0] ?? purl);

export function inspectBom(bom: CdxBom): BomInsight {
  const problems: string[] = [];
  const components = flattenComponents(bom.components);
  const byRef = new Map(components.filter((c) => c['bom-ref']).map((c) => [c['bom-ref'] as string, c]));
  const graph = new Map((bom.dependencies ?? []).map((d) => [d.ref, d.dependsOn ?? []]));

  if (bom.bomFormat !== 'CycloneDX') problems.push(`bomFormat is "${bom.bomFormat}", expected "CycloneDX"`);
  const root = bom.metadata?.component;
  const rootRef = root?.['bom-ref'];
  if (!root) problems.push('metadata.component missing → direct/transitive cannot be derived');
  if (root && !rootRef) problems.push('metadata.component has no bom-ref');
  if (!bom.dependencies?.length) problems.push('dependencies graph missing or empty');
  if (rootRef && !graph.has(rootRef)) problems.push(`root ${rootRef} has no entry in dependencies[]`);

  // BFS from the root: depth 1 = direct, deeper = transitive. Keeps the first (shortest) path.
  const paths = new Map<string, string[]>();
  if (rootRef) {
    const rootLabel = root ? label(root) : rootRef;
    const queue: { ref: string; path: string[] }[] = [{ ref: rootRef, path: [rootLabel] }];
    for (let item = queue.shift(); item; item = queue.shift()) {
      for (const child of graph.get(item.ref) ?? []) {
        if (paths.has(child) || child === rootRef) continue;
        const component = byRef.get(child);
        const childPath = [...item.path, component ? label(component) : child];
        paths.set(child, childPath);
        queue.push({ ref: child, path: childPath });
      }
    }
  }

  const insights = components.map((c): ComponentInsight => {
    const ref = c['bom-ref'] ?? '';
    const path = paths.get(ref) ?? [];
    const relationship: Relationship = path.length === 0 ? 'unreachable' : path.length === 2 ? 'direct' : 'transitive';
    const properties = Object.fromEntries(
      (c.properties ?? []).filter((p) => INTERESTING_PROPERTIES.test(p.name)).map((p) => [p.name, p.value ?? '']),
    );
    return {
      bomRef: ref,
      coordinates: coordinatesOf(c),
      version: c.version ?? '',
      ...(c.purl ? { purl: c.purl } : {}),
      ...(c.scope ? { scope: c.scope } : {}),
      relationship,
      path,
      properties,
    };
  });

  for (const c of components) if (!c['bom-ref']) problems.push(`component ${label(c)} has no bom-ref`);
  for (const ref of graph.keys()) if (ref !== rootRef && !byRef.has(ref)) problems.push(`dependencies[] references unknown bom-ref ${ref}`);

  const versionsByCoordinates = new Map<string, Set<string>>();
  for (const c of components) {
    const set = versionsByCoordinates.get(coordinatesOf(c)) ?? new Set<string>();
    set.add(c.version ?? '');
    versionsByCoordinates.set(coordinatesOf(c), set);
  }

  const count = (r: Relationship) => insights.filter((i) => i.relationship === r).length;
  const byScope: Record<string, number> = {};
  for (const i of insights) byScope[i.scope ?? '(none)'] = (byScope[i.scope ?? '(none)'] ?? 0) + 1;

  return {
    bomFormat: bom.bomFormat,
    specVersion: bom.specVersion,
    ...(bom.serialNumber ? { serialNumber: bom.serialNumber } : {}),
    ...(root
      ? {
          root: {
            ...(rootRef ? { bomRef: rootRef } : {}),
            coordinates: coordinatesOf(root),
            ...(root.version ? { version: root.version } : {}),
            ...(root.purl ? { purl: root.purl } : {}),
          },
        }
      : {}),
    counts: {
      components: insights.length,
      direct: count('direct'),
      transitive: count('transitive'),
      unreachable: count('unreachable'),
      withoutPurl: insights.filter((i) => !i.purl).length,
      byScope,
    },
    multipleVersions: [...versionsByCoordinates]
      .filter(([, versions]) => versions.size > 1)
      .map(([coordinates, versions]) => ({ coordinates, versions: [...versions].sort() })),
    components: insights,
    problems,
  };
}

/** Returns the expected PURLs (compared without qualifiers) that are NOT present in the BOM. */
export function missingPurls(insight: BomInsight, expected: readonly string[]): string[] {
  const present = new Set(insight.components.flatMap((c) => (c.purl ? [basePurl(c.purl)] : [])));
  return expected.filter((purl) => !present.has(basePurl(purl)));
}
