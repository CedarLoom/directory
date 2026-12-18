import type { HistoryFile, ItemRecord, Kind, PopularityFile, Rubric, ScoredKind } from '../data-types.ts';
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

/** What the build adds to an item's data, in `data/site/items/<kind>/<id>.json`. */
export interface ItemLinks {
  readonly related?: readonly RelatedItem[];
  /** The id of the plugin that holds a skill, when that plugin has a page. */
  readonly plugin?: string;
}

/** The data files an item page reads, each undefined when the data has no such file. */
export interface ItemFiles {
  record(kind: Kind, id: string): Promise<ItemRecord | undefined>;
  history(kind: Kind, id: string): Promise<HistoryFile | undefined>;
  popularity(ref: string): Promise<PopularityFile | undefined>;
  links(kind: Kind, id: string): Promise<ItemLinks | undefined>;
}

// The ids the data contracts allow, so an address cannot name a file outside the item's own.
const itemId = /^[a-z0-9][a-z0-9._-]*$/;

type RubricLoader = (kind: ScoredKind, version: string) => Promise<Rubric>;

/** The rubric that scored record; none for an unscored record, such as any extension's. */
function rubricOf(record: ItemRecord, loadRubric: RubricLoader): Promise<Rubric> | undefined {
  const scoredBy = record.score?.rubric;
  return record.kind === 'extension' || scoredBy === undefined ? undefined : loadRubric(record.kind, scoredBy.version);
}

/**
 * The record of an item with its score history, star snapshots, scoring rubric, related items and plugin; undefined
 * for an id the data does not hold.
 */
export async function loadItem(
  kind: Kind,
  id: string,
  files: ItemFiles,
  loadRubric: RubricLoader,
): Promise<Item | undefined> {
  if (!itemId.test(id)) return undefined;
  const [record, history, links] = await Promise.all([
    files.record(kind, id),
    files.history(kind, id),
    files.links(kind, id),
  ]);
  if (record === undefined) return undefined;
  const starsRef = record.popularity.find((entry) => entry.signal === 'stars');
  const [stars, rubric] = await Promise.all([
    starsRef === undefined || !('ref' in starsRef) ? undefined : files.popularity(starsRef.ref),
    rubricOf(record, loadRubric),
  ]);
  return { record, history, popularity: stars, rubric, plugin: links?.plugin, related: links?.related ?? [] };
}
