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
  /** How the summary model placed the item beside CedarLoom. */
  fit: Row['fit'];
  archived: boolean;
  fromMakers: boolean;
  flagCount: number;
  /** The most serious of the counted flags; undefined without them. */
  top: TopSeverity | undefined;
  /** The score history, oldest first: one entry per change of the total or the rubric version. */
  history: readonly { date: string; rubric: string; total: number; measurementError?: true }[];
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
  top: (TileRow & { score: number })[];
  stars: (TileRow & { stars: number })[];
  new: (TileRow & { listed: string; score?: number })[];
  complements: (TileRow & { score: number })[];
  rising: (TileRow & { gain: number })[];
  safety: (TileRow & { flagCount: number; top: TopSeverity })[];
  gainers: (TileRow & { change: number })[];
  losers: (TileRow & { change: number })[];
  releases: (TileRow & { tag: string; date: string })[];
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
    fit: row.fit,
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

/** The score change over 30 days under one rubric version, so a new rubric moves no item; undefined without it. */
function scoreChange(item: TileItem, runDate: string): number | undefined {
  const from = daysBefore(runDate, 30);
  const entries = item.history.filter((entry) => entry.measurementError !== true);
  const now = entries.at(-1);
  // The history writes an entry only on a change, so the total in effect at the window start is the last entry before it.
  const before = entries.findLast((entry) => entry.date <= from);
  if (now === undefined || before === undefined || before.rubric !== now.rubric) return undefined;
  return now.total - before.total;
}

function scoreChanges(items: readonly TileItem[], runDate: string, sign: 1 | -1): (TileRow & { change: number })[] {
  return tileRows(
    items.flatMap((item) => {
      const change = scoreChange(item, runDate);
      if (change === undefined || change * sign < 5) return [];
      return [{ item, key: change * sign, row: { ...ref(item), change } }];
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

function mostStarred(items: readonly TileItem[]): FrontTiles['stars'] {
  return tileRows(
    items.flatMap((item) =>
      item.stars === undefined ? [] : [{ item, key: item.stars, row: { ...ref(item), stars: item.stars } }],
    ),
  );
}

function complements(items: readonly TileItem[]): FrontTiles['complements'] {
  return tileRows(
    items.flatMap((item) =>
      item.fit !== 'complements' || item.score === undefined
        ? []
        : [{ item, key: item.score, row: { ...ref(item), score: item.score } }],
    ),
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
    stars: mostStarred(listed),
    new: newItems(listed, runDate),
    complements: complements(listed),
    rising: rising(listed),
    safety: safety(listed),
    gainers: scoreChanges(listed, runDate, 1),
    losers: scoreChanges(listed, runDate, -1),
    releases: releases(listed, runDate),
  };
}
