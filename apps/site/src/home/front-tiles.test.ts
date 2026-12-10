import { expect, test } from 'vitest';
import { frontTiles, type TileItem } from './front-tiles.ts';

const runAt = '2026-12-31T04:00:00Z';

function item(id: string, fields: Partial<TileItem> = {}): TileItem {
  return {
    kind: 'skill',
    id,
    name: id,
    repo: id,
    score: undefined,
    stars: undefined,
    starsGained30d: undefined,
    installs: undefined,
    installs24h: undefined,
    hotChange24h: undefined,
    hotRank: undefined,
    archived: false,
    fromMakers: false,
    flagCount: 0,
    top: undefined,
    history: [],
    latestRelease: undefined,
    ...fields,
  };
}

function ids(rows: readonly { id: string }[]): string[] {
  return rows.map((row) => row.id);
}

test('lets into Rising only repositories with 50 stars at the window start and a gain of 20', () => {
  const tiles = frontTiles(
    [
      item('a', { stars: 70, starsGained30d: 20 }),
      item('b', { stars: 69, starsGained30d: 20 }),
      item('c', { stars: 100, starsGained30d: 19 }),
      item('d', { stars: 500, starsGained30d: 300 }),
      item('e', { stars: 90, starsGained30d: 40 }),
      item('f', { stars: 900 }),
    ],
    runAt,
  );
  expect(tiles.rising.map((row) => [row.id, row.gain])).toEqual([
    ['d', 300],
    ['e', 40],
    ['a', 20],
  ]);
});

test('shows one item per repository, the highest-scoring one, and at most 6 rows', () => {
  const tiles = frontTiles(
    [
      item('a1', { repo: 'r', score: 60 }),
      item('a2', { repo: 'r', score: 80 }),
      ...['b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id, rank) => item(id, { score: 70 - rank })),
    ],
    runAt,
  );
  expect(ids(tiles.top)).toEqual(['a2', 'b', 'c', 'd', 'e', 'f']);
});

test('leaves a tile empty when fewer than 3 items qualify', () => {
  const tiles = frontTiles(
    [
      item('a', { flagCount: 2, top: { severity: 'medium', count: 2 } }),
      item('b', { flagCount: 1, top: { severity: 'medium', count: 1 } }),
      item('c', { score: 50 }),
    ],
    runAt,
  );
  expect(tiles.safety).toEqual([]);
});

test('orders Safety watch by severity, then its count, then all flags, and leaves archived items out', () => {
  const tiles = frontTiles(
    [
      item('a', { flagCount: 3, top: { severity: 'medium', count: 3 } }),
      item('b', { flagCount: 3, top: { severity: 'high', count: 3 } }),
      item('c', { flagCount: 4, top: { severity: 'high', count: 1 } }),
      item('d', { flagCount: 2, top: { severity: 'high', count: 2 } }),
      item('e', { flagCount: 5, top: { severity: 'medium', count: 1 } }),
      item('f', { flagCount: 2, top: { severity: 'high', count: 1 } }),
      item('g', { flagCount: 9, top: { severity: 'high', count: 9 }, archived: true }),
    ],
    runAt,
  );
  expect(tiles.safety.map((row) => [row.id, row.flagCount, row.top.severity, row.top.count])).toEqual([
    ['b', 3, 'high', 3],
    ['d', 2, 'high', 2],
    ['c', 4, 'high', 1],
    ['f', 2, 'high', 1],
    ['a', 3, 'medium', 3],
    ['e', 5, 'medium', 1],
  ]);
});

test('moves items by 5 points or more over 30 days and leaves out a history shorter than the window', () => {
  const tiles = frontTiles(
    [
      item('up', {
        history: [
          { date: '2026-11-20', total: 70 },
          { date: '2026-12-10', total: 77 },
        ],
      }),
      item('down', {
        history: [
          { date: '2026-12-01', total: 80 },
          { date: '2026-12-20', total: 74 },
        ],
      }),
      item('even', {
        history: [
          { date: '2026-11-01', total: 60 },
          { date: '2026-12-30', total: 65 },
        ],
      }),
      item('small', {
        history: [
          { date: '2026-11-01', total: 60 },
          { date: '2026-12-30', total: 64 },
        ],
      }),
      item('short', {
        history: [
          { date: '2026-12-02', total: 40 },
          { date: '2026-12-30', total: 90 },
        ],
      }),
    ],
    runAt,
  );
  expect(tiles.movers.map((row) => [row.id, row.change])).toEqual([
    ['up', 7],
    ['down', -6],
    ['even', 5],
  ]);
});

test('lists as new the items first listed in the last 7 days once the history reaches past that window', () => {
  const items = [
    item('old', { history: [{ date: '2026-12-24', total: 50 }] }),
    item('a', { score: 60, history: [{ date: '2026-12-25', total: 60 }] }),
    item('b', { score: 80, history: [{ date: '2026-12-31', total: 80 }] }),
    item('c', { score: 70, history: [{ date: '2026-12-28', total: 70 }] }),
  ];
  expect(frontTiles(items, runAt).new.map((row) => [row.id, row.listed])).toEqual([
    ['b', '2026-12-31'],
    ['c', '2026-12-28'],
    ['a', '2026-12-25'],
  ]);
  expect(frontTiles(items.slice(1), runAt).new).toEqual([]);
});

test('lists releases of the last 14 days, newest first', () => {
  const tiles = frontTiles(
    [
      item('a', { latestRelease: { tag: 'v1.0.0', date: '2026-12-18' } }),
      item('b', { latestRelease: { tag: 'v2.0.0', date: '2026-12-17' } }),
      item('c', { latestRelease: { tag: 'v0.3.0', date: '2026-12-30' } }),
      item('d', { latestRelease: { tag: 'v0.1.0', date: '2026-12-20' } }),
    ],
    runAt,
  );
  expect(tiles.releases.map((row) => [row.id, row.tag])).toEqual([
    ['c', 'v0.3.0'],
    ['d', 'v0.1.0'],
    ['a', 'v1.0.0'],
  ]);
});

test('ranks Popular, Trending and Hot skills one per repo, with hotRank 1 first, and omits archived or fewer than 3', () => {
  const items = [
    item('s1', { repo: 'r1', installs: 5000, installs24h: 400, hotChange24h: 19, hotRank: 2 }),
    item('s1-dup', { repo: 'r1', installs: 1000, installs24h: 100, hotChange24h: 5, hotRank: 4 }),
    item('s2', { repo: 'r2', installs: 9000, installs24h: 200, hotChange24h: 19, hotRank: 1 }),
    item('s3', { repo: 'r3', installs: 3000, installs24h: 800, hotChange24h: 12, hotRank: 3 }),
    item('arch', { repo: 'r4', installs: 99_999, installs24h: 9999, hotChange24h: 99, hotRank: 1, archived: true }),
    item('plug', { kind: 'plugin', repo: 'r5', installs: 99_999, installs24h: 9999, hotChange24h: 99, hotRank: 1 }),
  ];
  const tiles = frontTiles(items, runAt);
  expect({
    popular: tiles.popularSkills.map((row) => [row.id, row.installs]),
    trending: tiles.trendingSkills.map((row) => [row.id, row.installs24h]),
    hot: tiles.hotSkills.map((row) => [row.id, row.change]),
    tooFew: frontTiles(items.slice(0, 2), runAt).popularSkills,
  }).toEqual({
    popular: [
      ['s2', 9000],
      ['s1', 5000],
      ['s3', 3000],
    ],
    trending: [
      ['s3', 800],
      ['s1', 400],
      ['s2', 200],
    ],
    hot: [
      ['s2', 19],
      ['s1', 19],
      ['s3', 12],
    ],
    tooFew: [],
  });
});

test('lists every makers item, plugins first, then by name, whether it ranks or not', () => {
  const tiles = frontTiles(
    [
      item('m1', { name: 'zeta', fromMakers: true }),
      item('m2', { kind: 'plugin', name: 'workflow', fromMakers: true }),
      item('m3', { kind: 'mcp-server', name: 'alpha', fromMakers: true }),
      item('o1', { name: 'beta', score: 99, installs: 900 }),
    ],
    runAt,
  );
  expect(ids(tiles.fromMakers)).toEqual(['m2', 'm3', 'm1']);
});
