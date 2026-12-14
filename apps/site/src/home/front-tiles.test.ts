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
    archived: false,
    fromMakers: false,
    flagCount: 0,
    top: undefined,
    history: [],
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

test('lists as new the items first listed in the last 7 days once the history reaches past that window', () => {
  const items = [
    item('old', { history: [{ date: '2026-12-24' }] }),
    item('a', { score: 60, history: [{ date: '2026-12-25' }] }),
    item('b', { score: 80, history: [{ date: '2026-12-31' }] }),
    item('c', { score: 70, history: [{ date: '2026-12-28' }] }),
  ];
  expect(frontTiles(items, runAt).new.map((row) => [row.id, row.listed])).toEqual([
    ['b', '2026-12-31'],
    ['c', '2026-12-28'],
    ['a', '2026-12-25'],
  ]);
  expect(frontTiles(items.slice(1), runAt).new).toEqual([]);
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
