import type { HistoryFile, ItemRecord, Kind, PopularityFile, Rubric } from '../data-types.ts';
import type { RelatedItem } from './related-items.ts';

export interface Item {
  record: ItemRecord;
  history: HistoryFile | undefined;
  popularity: PopularityFile | undefined;
  /** The rubric that scored the record. */
  rubric: Rubric | undefined;
  /** The id of the plugin that holds a skill, when that plugin has a page. */
  plugin: string | undefined;
  related: readonly RelatedItem[];
}

/** What the build adds to an item's data, in `data/site/items/<kind>/<id>.json`; an item with neither has no file. */
export interface ItemLinks {
  readonly related?: readonly RelatedItem[];
  /** The id of the plugin that holds a skill, when that plugin has a page. */
  readonly plugin?: string;
}

/**
 * The record of an item with its score history, star snapshots, scoring rubric, related items and plugin, read with
 * `read` from the site's data folder; undefined for an id the data does not hold.
 */
export async function loadItem(
  kind: Kind,
  id: string,
  read: (path: string) => Promise<unknown>,
  loadRubric: (kind: Kind, version: string) => Promise<Rubric>,
): Promise<Item | undefined> {
  const [record, history, links] = (await Promise.all([
    read(`v1/records/${kind}/${id}.json`),
    read(`v1/history/${kind}/${id}.json`),
    read(`site/items/${kind}/${id}.json`),
  ])) as [ItemRecord | undefined, HistoryFile | undefined, ItemLinks | undefined];
  if (record === undefined) return undefined;
  const starsRef = record.popularity.find((entry) => entry.signal === 'stars');
  const scoredBy = record.score?.rubric;
  const [stars, rubric] = await Promise.all([
    starsRef === undefined || !('ref' in starsRef)
      ? undefined
      : (read(`v1/popularity/${starsRef.ref}.json`) as Promise<PopularityFile | undefined>),
    scoredBy === undefined ? undefined : loadRubric(kind, scoredBy.version),
  ]);
  return { record, history, popularity: stars, rubric, plugin: links?.plugin, related: links?.related ?? [] };
}
