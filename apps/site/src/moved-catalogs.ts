import type { ItemRecord, Row } from './data-types.ts';

/**
 * The plugin each marketplace without a catalog page is shown as, by marketplace id: the one plugin whose installs name
 * that marketplace, so a former catalog address of a one-plugin marketplace leads to its plugin.
 */
export function movedCatalogs(rows: readonly Row[], records: readonly ItemRecord[]): Record<string, string> {
  const catalogs = new Set(rows.filter(({ kind }) => kind === 'marketplace').map(({ id }) => id));
  const plugins = new Map<string, string[]>();
  for (const record of records) {
    if (record.kind !== 'plugin') continue;
    for (const { marketplace } of record.installs ?? [])
      if (!catalogs.has(marketplace)) plugins.set(marketplace, [...(plugins.get(marketplace) ?? []), record.id]);
  }
  return Object.fromEntries(
    [...plugins].flatMap(([id, [only, ...others]]) => (only !== undefined && others.length === 0 ? [[id, only]] : [])),
  );
}
