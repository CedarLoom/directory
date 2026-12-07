import type { CodeUse, IndexFile, Kind, LicenseClass, Maintenance, Row } from './data-types.ts';

/** Returns the list as given; it does not compile when the list misses a value of `T`. */
function everyValueOf<T extends string>() {
  return <const L extends readonly T[]>(list: L & ([T] extends [L[number]] ? unknown : never)): L => list;
}

export const kinds = everyValueOf<Kind>()(['skill', 'plugin', 'mcp-server']);
/** The path segment of each kind's pages. */
export const kindPaths: Readonly<Record<Kind, string>> = {
  skill: 'skill',
  plugin: 'plugin',
  'mcp-server': 'mcp-server',
};

/** Whether a raw index row belongs to one of the kinds the site lists. */
export function isListedRow(row: IndexFile['items'][number]): row is Row {
  return row.kind === 'skill' || row.kind === 'plugin' || row.kind === 'mcp-server';
}

/** The kind whose pages a path segment names, or undefined for a segment no kind's pages use. */
export function kindOfPath(segment: string): Kind | undefined {
  return kinds.find((kind) => kindPaths[kind] === segment);
}

export const licenseClasses = everyValueOf<LicenseClass>()([
  'permissive',
  'copyleft',
  'source-available',
  'none',
  'withheld',
]);
export const maintenanceStates = everyValueOf<Maintenance>()(['active', 'inactive', 'archived', 'unknown']);
export const codeUses = everyValueOf<CodeUse>()(['no-code-found', 'runs-code', 'unknown']);
