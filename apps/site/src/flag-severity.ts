import type { Flag, Rubric } from './data-types.ts';

export type FlagSeverity = 'high' | 'medium' | 'info' | 'positive';

/** The severities from the most to the least serious. */
export const severityOrder: readonly FlagSeverity[] = ['high', 'medium', 'info', 'positive'];

// From 10 points on, one flag costs a tenth of the 100-point total or more.
export const highPenalty = 10;

/** How serious a flag is under the rubric that scored the item: its penalty sets it, and no rubric or no penalty is info. */
export function flagSeverity(flag: Flag, rubric: Pick<Rubric, 'flagPenalties'> | undefined): FlagSeverity {
  const points = rubric?.flagPenalties.find((penalty) => penalty.flag === flag)?.points ?? 0;
  if (points >= highPenalty) return 'high';
  if (points > 0) return 'medium';
  return points < 0 ? 'positive' : 'info';
}

export interface TopSeverity {
  severity: FlagSeverity;
  /** How many of the flags have that severity. */
  count: number;
}

/** The most serious severity among the flags with how many have it; undefined without flags. */
export function topSeverity(
  flags: readonly Flag[],
  rubric: Pick<Rubric, 'flagPenalties'> | undefined,
): TopSeverity | undefined {
  const severities = flags.map((flag) => flagSeverity(flag, rubric));
  const severity = severityOrder.find((candidate) => severities.includes(candidate));
  if (severity === undefined) return undefined;
  return { severity, count: severities.filter((candidate) => candidate === severity).length };
}
