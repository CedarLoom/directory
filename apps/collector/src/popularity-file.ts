import type { PopularityFile } from '@directory/contracts';

export const dayMs = 86_400_000;

function isoDate(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

/** The Monday of the date's ISO week. */
function weekStart(date: string): string {
  const time = Date.parse(date);
  const daysSinceMonday = (new Date(time).getUTCDay() + 6) % 7;
  return isoDate(time - daysSinceMonday * dayMs);
}

/**
 * The file with the run's star count: unchanged when the count equals the last snapshot, else one snapshot per week,
 * dated the Monday of the run's week, which a later run in the same week overwrites or, back at the count before, removes.
 */
export function withSnapshot(
  file: PopularityFile | undefined,
  id: string,
  stars: number,
  runDate: string,
): PopularityFile {
  const snapshots = file?.snapshots ?? [];
  const last = snapshots.at(-1);
  if (file !== undefined && last?.stars === stars) return file;
  const date = weekStart(runDate);
  const kept = last?.date === date ? snapshots.slice(0, -1) : snapshots;
  return { schemaVersion: 1, id, snapshots: kept.at(-1)?.stars === stars ? kept : [...kept, { date, stars }] };
}

/** Stars minus the newest snapshot 30 or more days before the run date; undefined while no snapshot is that old. */
export function starsGained30d(file: PopularityFile, stars: number, runDate: string): number | undefined {
  const cutoff = isoDate(Date.parse(runDate) - 30 * dayMs);
  const base = file.snapshots.findLast((snapshot) => snapshot.date <= cutoff);
  return base === undefined ? undefined : stars - base.stars;
}

/**
 * Relative 30-day star change rate (`delta30 / max(baseStars, 20)`), negative when stars are lost and 0 while no
 * snapshot is at least 7 days old; quantized to whole percentage points so daily noise does not rewrite records.
 */
export function starTrend30d(file: PopularityFile | undefined, stars: number, runDate: string): number {
  if (file === undefined || file.snapshots.length === 0) return 0;
  const runTime = Date.parse(runDate);
  const cutoff30 = isoDate(runTime - 30 * dayMs);
  const cutoff7 = isoDate(runTime - 7 * dayMs);
  const base =
    file.snapshots.findLast((snapshot) => snapshot.date <= cutoff30) ??
    file.snapshots.find((snapshot) => snapshot.date <= cutoff7);
  if (base === undefined) return 0;
  const elapsedDays = Math.max(1, (runTime - Date.parse(base.date)) / dayMs);
  const delta30 = elapsedDays >= 30 ? stars - base.stars : (stars - base.stars) * (30 / elapsedDays);
  const rate = Math.min(1, Math.max(-1, delta30 / Math.max(base.stars, 20)));
  const quantized = Math.round(rate * 100) / 100;
  return quantized === 0 ? 0 : quantized;
}
