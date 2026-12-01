import { describe, expect, it } from 'vitest';
import { frontTiles, type TileItem } from './front-tiles.ts';

const runAt = '2026-12-31T04:00:00Z';

function item(id: string, fields: Partial<TileItem> = {}): TileItem {
  return { kind: 'skill', id, name: id, repo: id, archived: false, flagCount: 0, history: [], ...fields };
}

function ids(rows: readonly { id: string }[]): string[] {
  return rows.map((row) => row.id);
}

describe('frontTiles', () => {
  it('lets into Rising only repositories with 50 stars at the window start and a gain of 20', () => {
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

  it('shows one item per repository, the highest-scoring one, and at most 6 rows', () => {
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

  it('shows the empty state when fewer than 3 items qualify', () => {
    const tiles = frontTiles(
      [item('a', { flagCount: 2 }), item('b', { flagCount: 1 }), item('c', { score: 50 })],
      runAt,
    );
    expect(tiles.safety).toEqual([]);
  });

  it('orders Safety watch by flag count and leaves archived items out', () => {
    const tiles = frontTiles(
      [
        item('a', { flagCount: 1 }),
        item('b', { flagCount: 4 }),
        item('c', { flagCount: 2 }),
        item('d', { flagCount: 9, archived: true }),
      ],
      runAt,
    );
    expect(ids(tiles.safety)).toEqual(['b', 'c', 'a']);
  });

  it('moves items by 5 points or more over 30 days and leaves out a history shorter than the window', () => {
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

  it('lists as new the items first listed in the last 7 days once the history reaches past that window', () => {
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

  it('lists releases of the last 14 days, newest first', () => {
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
});
