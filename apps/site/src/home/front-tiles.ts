import type { HistoryFile, ItemRecord, Kind, Row } from '../data-types.ts';
import { severityOrder, type TopSeverity } from '../flag-severity.ts';

/** What the front page tiles read of one item, gathered at build time from its index row, record and score history. */
export interface TileItem {
  kind: Kind;
  id: string;
  name: string;
  /** The repository's popularity file id; the item's own id when the item has none. */
  repo: string;
  score: number | undefined;
  stars: number | undefined;
  starsGained30d: number | undefined;
  archived: boolean;
  fromMakers: boolean;
  flagCount: number;
  /** The most serious of the counted flags; undefined without them. */
  top: TopSeverity | undefined;
  /** The dates of the score history, oldest first: one entry per change of the total or the rubric version. */
  history: readonly { date: string }[];
}

/** An item as a tile row names it. */
export interface TileRow {
  kind: Kind;
  id: string;
  name: string;
}

/** The rows of each tile with the figures it shows; an empty list hides the tile. */
export interface FrontTiles {
  fromMakers: TileRow[];
  top: (TileRow & { score: number })[];
  new: (TileRow & { listed: string; score?: number })[];
  rising: (TileRow & { gain: number })[];
  safety: (TileRow & { flagCount: number; top: TopSeverity })[];
}

const maxRows = 6;
const minRows = 3;

interface Candidate<R> {
  item: TileItem;
  /** Orders the tile, highest first. */
  key: number;
  row: R;
}

/** What the tiles read of an item; `history` is undefined when the item has no score history file. */
export function tileItem(
  row: Row,
  record: ItemRecord,
  history: HistoryFile | undefined,
  flags: TopSeverity | undefined,
): TileItem {
  const stars = record.popularity.find((entry) => entry.signal === 'stars');
  return {
    kind: row.kind,
    id: row.id,
    name: row.name,
    repo: stars !== undefined && 'ref' in stars ? stars.ref : row.id,
    score: row.score,
    stars: row.stars,
    starsGained30d: row.starsGained30d,
    archived: row.archived,
    fromMakers: row.fromMakers === true,
    flagCount: row.flagCount,
    top: flags,
    history: history?.entries ?? [],
  };
}

function daysBefore(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
}

/** Highest key first, then highest score, then id. */
function byRank(a: Candidate<unknown>, b: Candidate<unknown>): number {
  return b.key - a.key || (b.item.score ?? -1) - (a.item.score ?? -1) || (a.item.id < b.item.id ? -1 : 1);
}

/** The rows of a tile in rank order: one per repository, at most six, none under three. */
function tileRows<R>(candidates: Candidate<R>[]): R[] {
  const repos = new Set<string>();
  const rows: R[] = [];
  for (const { item, row } of candidates.toSorted(byRank)) {
    if (rows.length === maxRows) break;
    if (repos.has(item.repo)) continue;
    repos.add(item.repo);
    rows.push(row);
  }
  return rows.length < minRows ? [] : rows;
}

function ref({ kind, id, name }: TileItem): TileRow {
  return { kind, id, name };
}

/** Every makers' item, whatever its rank: plugins first, then by name. */
function fromMakers(items: readonly TileItem[]): FrontTiles['fromMakers'] {
  const rank = (item: TileItem) => (item.kind === 'plugin' ? 0 : 1);
  return items
    .filter((item) => item.fromMakers)
    .toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en'))
    .map(ref);
}

function rising(items: readonly TileItem[]): FrontTiles['rising'] {
  return tileRows(
    items.flatMap((item) => {
      const { stars, starsGained30d: gain } = item;
      if (stars === undefined || gain === undefined || stars - gain < 50 || gain < 20) return [];
      return [{ item, key: gain, row: { ...ref(item), gain } }];
    }),
  );
}

function safety(items: readonly TileItem[]): FrontTiles['safety'] {
  return tileRows(
    items.flatMap((item) => {
      const { top: flags, flagCount } = item;
      if (flags === undefined) return [];
      // The most serious severity first, then how many flags have it, then all flags; an item has far fewer than 100 flags.
      const key =
        (severityOrder.length - severityOrder.indexOf(flags.severity)) * 10_000 + flags.count * 100 + flagCount;
      return [{ item, key, row: { ...ref(item), flagCount, top: flags } }];
    }),
  );
}

function newItems(items: readonly TileItem[], runDate: string): FrontTiles['new'] {
  const since = daysBefore(runDate, 7);
  // Every item counts as first listed on the first run, so the tile waits until a history starts before its window.
  if (!items.some((item) => item.history[0] !== undefined && item.history[0].date <= since)) return [];
  return tileRows(
    items.flatMap((item) => {
      const first = item.history[0]?.date;
      if (first === undefined || first <= since) return [];
      const row: FrontTiles['new'][number] = { ...ref(item), listed: first };
      if (item.score !== undefined) row.score = item.score;
      return [{ item, key: item.score ?? -1, row }];
    }),
  );
}

function top(items: readonly TileItem[]): FrontTiles['top'] {
  return tileRows(
    items.flatMap((item) => {
      if (item.score === undefined) return [];
      return [{ item, key: item.score, row: { ...ref(item), score: item.score } }];
    }),
  );
}

/** Selects the rows of every front page tile; `runAt` is the run's date and time. Archived items enter no tile. */
export function frontTiles(items: readonly TileItem[], runAt: string): FrontTiles {
  const runDate = runAt.slice(0, 10);
  const listed = items.filter((item) => !item.archived);
  return {
    fromMakers: fromMakers(listed),
    top: top(listed),
    new: newItems(listed, runDate),
    rising: rising(listed),
    safety: safety(listed),
  };
}
