import type { CodeUse, Kind, LicenseClass, Maintenance } from './data-types.ts';

/** Returns the list as given; it does not compile when the list misses a value of `T`. */
function everyValueOf<T extends string>() {
  return <const L extends readonly T[]>(list: L & ([T] extends [L[number]] ? unknown : never)): L => list;
}

export const kinds = everyValueOf<Kind>()([
  'marketplace',
  'plugin',
  'skill',
  'agent',
  'hook',
  'mcp-server',
  'output-style',
]);
/** The path segment of each kind's pages: the marketplace kind's pages are its catalogs. */
export const kindPaths: Readonly<Record<Kind, string>> = {
  marketplace: 'catalog',
  plugin: 'plugin',
  skill: 'skill',
  agent: 'agent',
  hook: 'hook',
  'mcp-server': 'mcp-server',
  'output-style': 'output-style',
};

/** The kind whose pages a path segment names, or undefined for a segment no kind's pages use. */
export function kindOfPath(segment: string): Kind | undefined {
  return kinds.find((kind) => kindPaths[kind] === segment);
}

/** The path segment of the catalog pages before they were named catalogs; its addresses redirect. */
export const formerCatalogPath = 'marketplace';

export const licenseClasses = everyValueOf<LicenseClass>()([
  'permissive',
  'copyleft',
  'source-available',
  'none',
  'withheld',
]);
export const maintenanceStates = everyValueOf<Maintenance>()(['active', 'inactive', 'archived', 'unknown']);
export const codeUses = everyValueOf<CodeUse>()(['instructions-only', 'runs-code', 'unknown']);
