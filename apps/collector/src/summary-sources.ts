import type { HttpClient } from './http-client.ts';
import { readItemFiles } from './item-files.ts';
import type { ItemKind, ItemRecord } from './records.ts';

// The file a summary is written from, relative to the item's location.
const sourceFiles: Record<ItemKind, string> = {
  plugin: 'README.md',
  skill: 'SKILL.md',
  'mcp-server': 'README.md',
};

/** The source text of each record's summary; reuses texts already read (`known`) and reads only the rest. */
export async function readSummarySources(
  client: HttpClient,
  records: readonly ItemRecord[],
  known: ReadonlyMap<string, string> = new Map(),
): Promise<(string | undefined)[]> {
  const missing = records.map((record, index) => ({ record, index })).filter(({ record }) => !known.has(record.id));
  const reads = await readItemFiles(
    client,
    missing.map(({ record: { kind, location } }) => ({ location, file: sourceFiles[kind] })),
    false,
  );
  const texts: (string | undefined)[] = records.map(({ id }) => known.get(id));
  for (const [at, { index }] of missing.entries()) {
    const file = reads[at]?.file;
    texts[index] = file === undefined || file === 'too-large' ? undefined : file.text;
  }
  return texts;
}
