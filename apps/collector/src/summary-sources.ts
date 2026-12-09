import type { HttpClient } from './http-client.ts';
import { readItemFiles } from './item-files.ts';
import type { ItemKind, ItemRecord } from './records.ts';

// The file a summary is written from, relative to the item's location.
const sourceFiles: Record<ItemKind, string> = {
  plugin: 'README.md',
  skill: 'SKILL.md',
  'mcp-server': 'README.md',
};

/** Cache key for a record's summary source text, scoped by kind so a plugin and skill in one folder never collide. */
export function summarySourceKey(kind: ItemKind, id: string): string {
  return `${kind}/${id}`;
}

/** The source text of each record's summary; reuses texts already read (`known`, keyed by `summarySourceKey`) and reads only the rest. */
export async function readSummarySources(
  client: HttpClient,
  records: readonly Pick<ItemRecord, 'kind' | 'id' | 'location'>[],
  known: ReadonlyMap<string, string> = new Map(),
): Promise<(string | undefined)[]> {
  const missing = records
    .map((record, index) => ({ record, index }))
    .filter(({ record }) => !known.has(summarySourceKey(record.kind, record.id)));
  const reads = await readItemFiles(
    client,
    missing.map(({ record: { kind, location } }) => ({ location, file: sourceFiles[kind] })),
    'file',
  );
  const texts: (string | undefined)[] = records.map(({ kind, id }) => known.get(summarySourceKey(kind, id)));
  for (const [at, { index }] of missing.entries()) {
    const file = reads[at]?.file;
    texts[index] = file === undefined || file === 'too-large' ? undefined : file.text;
  }
  return texts;
}
