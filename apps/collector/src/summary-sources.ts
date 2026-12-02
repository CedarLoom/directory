import type { HttpClient } from './http-client.ts';
import { readItemFiles } from './item-files.ts';
import type { ItemKind, ItemRecord } from './records.ts';

// The file a summary is written from, relative to the item's location: an agent or output style is its own file.
const sourceFiles: Record<ItemKind, string> = {
  marketplace: 'README.md',
  plugin: 'README.md',
  skill: 'SKILL.md',
  agent: '',
  hook: 'README.md',
  'mcp-server': 'README.md',
  'output-style': '',
};

/** The source text of each record's summary; undefined for a missing, binary or too large file. */
export async function readSummarySources(
  client: HttpClient,
  records: readonly ItemRecord[],
): Promise<(string | undefined)[]> {
  const reads = await readItemFiles(
    client,
    records.map(({ kind, location }) => ({ location, file: sourceFiles[kind] })),
    false,
  );
  return reads.map(({ file }) => (file === 'too-large' ? undefined : file.text));
}
