import type { PopularityFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import { starsGained30d, starTrend30d, withSnapshot } from './popularity-file.ts';

const file: PopularityFile = {
  schemaVersion: 1,
  id: 'gh.example-org.tool',
  snapshots: [
    { date: '2026-09-28', stars: 100 },
    { date: '2026-10-05', stars: 120 },
    { date: '2026-10-19', stars: 150 },
    { date: '2026-11-09', stars: 170 },
  ],
};

it('measures the stars gained since the count 30 days before the run', () => {
  expect([
    starsGained30d(file, 200, '2026-11-16'),
    starsGained30d(file, 160, '2026-10-30'),
    starsGained30d(file, 120, '2026-10-27'),
  ]).toEqual([80, 60, undefined]);
});

it('adds a snapshot dated Monday only when the count changed, one per week', () => {
  expect(withSnapshot(file, file.id, 170, '2026-11-20')).toBe(file);
  expect(withSnapshot(file, file.id, 175, '2026-11-12').snapshots.slice(-2)).toEqual([
    { date: '2026-10-19', stars: 150 },
    { date: '2026-11-09', stars: 175 },
  ]);
  expect(withSnapshot(file, file.id, 180, '2026-11-22').snapshots.slice(-2)).toEqual([
    { date: '2026-11-09', stars: 170 },
    { date: '2026-11-16', stars: 180 },
  ]);
  expect(withSnapshot(file, file.id, 150, '2026-11-12').snapshots.slice(-2)).toEqual([
    { date: '2026-10-05', stars: 120 },
    { date: '2026-10-19', stars: 150 },
  ]);
  expect(withSnapshot(undefined, 'gh.example-org.new', 3, '2026-11-16')).toEqual({
    schemaVersion: 1,
    id: 'gh.example-org.new',
    snapshots: [{ date: '2026-11-16', stars: 3 }],
  });
});

it('measures 30-day relative star gain and loss, extrapolating from 7+ days and returning 0 without history', () => {
  // 2026-11-16 compares to 2026-10-05 (120 stars): +12 = +10%, -12 = -10%.
  expect(starTrend30d(file, 132, '2026-11-16')).toBe(0.1);
  expect(starTrend30d(file, 108, '2026-11-16')).toBe(-0.1);
  // 14 days after 2026-09-28 (100 stars): -5 stars in 14d -> -10.71 in 30d -> -0.11.
  expect(starTrend30d(file, 95, '2026-10-12')).toBe(-0.11);
  // Fewer than 7 days of history or no popularity file stays neutral (0).
  expect(starTrend30d(file, 150, '2026-10-02')).toBe(0);
  expect(starTrend30d(undefined, 150, '2026-11-16')).toBe(0);
});
