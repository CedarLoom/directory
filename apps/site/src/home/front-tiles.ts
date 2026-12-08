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
  installs: number | undefined;
  installs24h: number | undefined;
  hotChange24h: number | undefined;
  hotRank: number | undefined;
  archived: boolean;
  fromMakers: boolean;
  flagCount: number;
  /** The most serious of the counted flags; undefined without them. */
  top: TopSeverity | undefined;
  /** The score history, oldest first. */
  history: readonly { date: string; total: number }[];
  latestRelease: { tag: string; date: string } | undefined;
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
  popularSkills: (TileRow & { installs: number })[];
  trendingSkills: (TileRow & { installs24h: number })[];
  hotSkills: (TileRow & { change: number })[];
  rising: (TileRow & { gain: number })[];
  safety: (TileRow & { flagCount: number; top: TopSeverity })[];
  new: (TileRow & { listed: string; score?: number })[];
  movers: (TileRow & { change: number })[];
  releases: (TileRow & { tag: string; date: string })[];
  top: (TileRow & { score: number })[];
}

const maxRows = 6;
const minRows = 3;

interface Candidate<R> {
  item: TileItem;
  /** Orders the tile, highest first. */
  key: number;
  row: R;
}

function skillFields(row: Row): Pick<TileItem, 'installs' | 'installs24h' | 'hotChange24h' | 'hotRank'> {
  if (row.kind !== 'skill')
    return { installs: undefined, installs24h: undefined, hotChange24h: undefined, hotRank: undefined };
  return { installs: row.installs, installs24h: row.installs24h, hotChange24h: row.hotChange24h, hotRank: row.hotRank };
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
    ...skillFields(row),
    archived: row.archived,
    fromMakers: row.fromMakers === true,
    flagCount: row.flagCount,
    top: flags,
    history: history?.entries ?? [],
    latestRelease: record.maintenance?.latestRelease,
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
  const order = (item: TileItem) => [item.kind === 'plugin' ? 0 : 1, item.name, item.id] as const;
  return items
    .filter((item) => item.fromMakers)
    .toSorted((a, b) => {
      const [x, y] = [order(a), order(b)];
      if (x[0] !== y[0]) return x[0] - y[0];
      if (x[1] !== y[1]) return x[1] < y[1] ? -1 : 1;
      return x[2] < y[2] ? -1 : 1;
    })
    .map(ref);
}

function popularSkills(items: readonly TileItem[]): FrontTiles['popularSkills'] {
  return tileRows(
    items.flatMap((item) =>
      item.kind === 'skill' && item.installs !== undefined
        ? [{ item, key: item.installs, row: { ...ref(item), installs: item.installs } }]
        : [],
    ),
  );
}

function trendingSkills(items: readonly TileItem[]): FrontTiles['trendingSkills'] {
  return tileRows(
    items.flatMap((item) =>
      item.kind === 'skill' && item.installs24h !== undefined
        ? [{ item, key: item.installs24h, row: { ...ref(item), installs24h: item.installs24h } }]
        : [],
    ),
  );
}

function hotSkills(items: readonly TileItem[]): FrontTiles['hotSkills'] {
  return tileRows(
    items.flatMap((item) =>
      item.kind === 'skill' && item.hotRank !== undefined && item.hotChange24h !== undefined
        ? [{ item, key: -item.hotRank, row: { ...ref(item), change: item.hotChange24h } }]
        : [],
    ),
  );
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

function movers(items: readonly TileItem[], runDate: string): FrontTiles['movers'] {
  const from = daysBefore(runDate, 30);
  return tileRows(
    items.flatMap((item) => {
      // The total in effect at the window start; none when the history starts later.
      const before = item.history.findLast((entry) => entry.date <= from)?.total;
      const now = item.history.at(-1)?.total;
      if (before === undefined || now === undefined || Math.abs(now - before) < 5) return [];
      return [{ item, key: Math.abs(now - before), row: { ...ref(item), change: now - before } }];
    }),
  );
}

function releases(items: readonly TileItem[], runDate: string): FrontTiles['releases'] {
  const since = daysBefore(runDate, 14);
  return tileRows(
    items.flatMap((item) => {
      const release = item.latestRelease;
      if (release === undefined || release.date <= since) return [];
      return [{ item, key: Date.parse(release.date), row: { ...ref(item), ...release } }];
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
    popularSkills: popularSkills(listed),
    trendingSkills: trendingSkills(listed),
    hotSkills: hotSkills(listed),
    rising: rising(listed),
    safety: safety(listed),
    new: newItems(listed, runDate),
    movers: movers(listed, runDate),
    releases: releases(listed, runDate),
    top: top(listed),
  };
}
