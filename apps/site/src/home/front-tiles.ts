import type { Kind } from '../data-types.ts';

/** What the front page tiles read of one item, gathered at build time from its index row, record and score history. */
export interface TileItem {
  kind: Kind;
  id: string;
  name: string;
  /** The repository's popularity file id; the item's own id when the item has none. */
  repo: string;
  score?: number;
  stars?: number;
  starsGained30d?: number;
  archived: boolean;
  flagCount: number;
  /** The score history, oldest first. */
  history: readonly { date: string; total: number }[];
  latestRelease?: { tag: string; date: string };
}

/** An item as a tile row names it. */
export interface TileRow {
  kind: Kind;
  id: string;
  name: string;
}

/** The rows of each tile with the figures it shows; an empty list stands for the tile's empty state. */
export interface FrontTiles {
  rising: (TileRow & { gain: number })[];
  safety: (TileRow & { flagCount: number })[];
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

function daysBefore(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 10);
}

/** Highest key first, then highest score, then id; one row per repository, at most six, none under three. */
function tileRows<R>(candidates: Candidate<R>[]): R[] {
  const sorted = candidates.toSorted(
    (a, b) => b.key - a.key || (b.item.score ?? -1) - (a.item.score ?? -1) || (a.item.id < b.item.id ? -1 : 1),
  );
  const repos = new Set<string>();
  const rows: R[] = [];
  for (const { item, row } of sorted) {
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

/** The total in effect on a date: the newest entry on or before it; undefined when the history starts later. */
function totalOn(history: TileItem['history'], date: string): number | undefined {
  return history.findLast((entry) => entry.date <= date)?.total;
}

/** Selects the rows of every front page tile; `runAt` is the run's date and time. Archived items enter no tile. */
export function frontTiles(items: readonly TileItem[], runAt: string): FrontTiles {
  const runDate = runAt.slice(0, 10);
  const listed = items.filter((item) => !item.archived);
  const firstDates = items.flatMap((item) => item.history.slice(0, 1).map((entry) => entry.date));
  const newSince = daysBefore(runDate, 7);
  // Every item counts as first listed on the first run, so New waits until the history reaches past its window.
  const listedLongEnough = firstDates.some((date) => date <= newSince);
  const moversFrom = daysBefore(runDate, 30);
  const releasesSince = daysBefore(runDate, 14);

  return {
    rising: tileRows(
      listed.flatMap((item) => {
        const { stars, starsGained30d: gain } = item;
        if (stars === undefined || gain === undefined || stars - gain < 50 || gain < 20) return [];
        return [{ item, key: gain, row: { ...ref(item), gain } }];
      }),
    ),
    safety: tileRows(
      listed
        .filter((item) => item.flagCount > 0)
        .map((item) => ({ item, key: item.flagCount, row: { ...ref(item), flagCount: item.flagCount } })),
    ),
    new: tileRows(
      listed.flatMap((item) => {
        const first = item.history[0]?.date;
        if (!listedLongEnough || first === undefined || first <= newSince) return [];
        const row: FrontTiles['new'][number] = { ...ref(item), listed: first };
        if (item.score !== undefined) row.score = item.score;
        return [{ item, key: item.score ?? -1, row }];
      }),
    ),
    movers: tileRows(
      listed.flatMap((item) => {
        const before = totalOn(item.history, moversFrom);
        const now = item.history.at(-1)?.total;
        if (before === undefined || now === undefined || Math.abs(now - before) < 5) return [];
        return [{ item, key: Math.abs(now - before), row: { ...ref(item), change: now - before } }];
      }),
    ),
    releases: tileRows(
      listed.flatMap((item) => {
        const release = item.latestRelease;
        if (release === undefined || release.date <= releasesSince) return [];
        return [{ item, key: Date.parse(release.date), row: { ...ref(item), ...release } }];
      }),
    ),
    top: tileRows(
      listed.flatMap((item) =>
        item.score === undefined ? [] : [{ item, key: item.score, row: { ...ref(item), score: item.score } }],
      ),
    ),
  };
}
