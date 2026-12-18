import type { HistoryFile, ItemRecord, PopularityFile } from './data-types.ts';
import type { ItemFiles, ItemLinks } from './item/load-item.ts';

// Lazy globs, which only the prerender and the stories load: one module per file, read on demand.
const records = import.meta.glob<ItemRecord>('/data/v1/records/{skill,plugin}/*.json', { import: 'default' });
const histories = import.meta.glob<HistoryFile>('/data/v1/history/{skill,plugin}/*.json', { import: 'default' });
const popularity = import.meta.glob<PopularityFile>('/data/v1/popularity/*.json', { import: 'default' });
const links = import.meta.glob<ItemLinks>('/data/site/items/{skill,plugin}/*.json', { import: 'default' });

function load<T>(files: Record<string, () => Promise<T>>, path: string): Promise<T | undefined> {
  return files[`/data/${path}`]?.() ?? Promise.resolve(undefined);
}

/** The data files of the build's own data folder. */
export const globbed: ItemFiles = {
  record: (kind, id) => load(records, `v1/records/${kind}/${id}.json`),
  history: (kind, id) => load(histories, `v1/history/${kind}/${id}.json`),
  popularity: (ref) => load(popularity, `v1/popularity/${ref}.json`),
  links: (kind, id) => load(links, `site/items/${kind}/${id}.json`),
};
