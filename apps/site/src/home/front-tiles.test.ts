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
    fit: 'not-assessed',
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

function history(rubric: string, ...points: [string, number][]): TileItem['history'] {
  return points.map(([date, total]) => ({ date, rubric, total }));
}

test('splits score changes of 5 points or more over 30 days into gainers and losers under one rubric version', () => {
  const tiles = frontTiles(
    [
      item('up', { history: history('3.0.0', ['2026-11-20', 70], ['2026-12-10', 77]) }),
      item('up-more', { history: history('3.0.0', ['2026-11-01', 60], ['2026-12-30', 72]) }),
      item('even', { history: history('3.0.0', ['2026-11-01', 60], ['2026-12-30', 65]) }),
      item('small', { history: history('3.0.0', ['2026-11-01', 60], ['2026-12-30', 64]) }),
      item('down', { history: history('3.0.0', ['2026-11-01', 80], ['2026-12-20', 74]) }),
      item('down-more', { history: history('3.0.0', ['2026-10-01', 90], ['2026-12-20', 70]) }),
      item('down-even', { history: history('3.0.0', ['2026-11-30', 50], ['2026-12-29', 45]) }),
      item('short', { history: history('3.0.0', ['2026-12-02', 40], ['2026-12-30', 90]) }),
      item('new-rubric', {
        history: [...history('2.0.0', ['2026-11-01', 40]), ...history('3.0.0', ['2026-12-20', 90])],
      }),
      item('error', {
        history: [
          ...history('3.0.0', ['2026-11-01', 60]),
          { date: '2026-12-30', rubric: '3.0.0', total: 95, measurementError: true },
        ],
      }),
    ],
    runAt,
  );
  expect({
    gainers: tiles.gainers.map((row) => [row.id, row.change]),
    losers: tiles.losers.map((row) => [row.id, row.change]),
  }).toEqual({
    gainers: [
      ['up-more', 12],
      ['up', 7],
      ['even', 5],
    ],
    losers: [
      ['down-more', -20],
      ['down', -6],
      ['down-even', -5],
    ],
  });
});

test('ranks Most starred by stars and Pairs well with CedarLoom by score among complementing items only', () => {
  const tiles = frontTiles(
    [
      item('a', { stars: 900, score: 50, fit: 'complements' }),
      item('b', { stars: 12_000, score: 90, fit: 'overlaps' }),
      item('c', { stars: 40, score: 80, fit: 'complements' }),
      item('d', { stars: 3000, score: 70, fit: 'complements' }),
      item('e', { score: 99, fit: 'may-conflict' }),
    ],
    runAt,
  );
  expect({
    stars: tiles.stars.map((row) => [row.id, row.stars]),
    complements: tiles.complements.map((row) => [row.id, row.score]),
  }).toEqual({
    stars: [
      ['b', 12_000],
      ['d', 3000],
      ['a', 900],
      ['c', 40],
    ],
    complements: [
      ['c', 80],
      ['d', 70],
      ['a', 50],
    ],
  });
});

test('lists as new the items first listed in the last 7 days once the history reaches past that window', () => {
  const items = [
    item('old', { history: [{ date: '2026-12-24', rubric: '3.0.0', total: 50 }] }),
    item('a', { score: 60, history: [{ date: '2026-12-25', rubric: '3.0.0', total: 60 }] }),
    item('b', { score: 80, history: [{ date: '2026-12-31', rubric: '3.0.0', total: 80 }] }),
    item('c', { score: 70, history: [{ date: '2026-12-28', rubric: '3.0.0', total: 70 }] }),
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

test('lists every makers item, plugins first, then by name, whether it ranks or not', () => {
  const tiles = frontTiles(
    [
      item('m1', { name: 'zeta', fromMakers: true }),
      item('m2', { kind: 'plugin', name: 'workflow', fromMakers: true }),
      item('m3', { name: 'alpha', fromMakers: true }),
      item('o1', { name: 'beta', score: 99 }),
    ],
    runAt,
  );
  expect(ids(tiles.fromMakers)).toEqual(['m2', 'm3', 'm1']);
});
