import { safetyFlags } from '@directory/scoring/score';
import type { Flag, Rubric } from './data-types.ts';

export type FlagSeverity = 'high' | 'medium';

/** The severities from the most to the least serious. */
export const severityOrder: readonly FlagSeverity[] = ['high', 'medium'];

// From 10 points on, one flag costs a tenth of the 100-point total or more.
export const highPenalty = 10;

/** How serious a safety flag is under the rubric that scored the item, from the points it takes off. */
export function flagSeverity(flag: Flag, rubric: Pick<Rubric, 'flagPenalties'>): FlagSeverity {
  const points = rubric.flagPenalties.find((penalty) => penalty.flag === flag)?.points ?? 0;
  return points >= highPenalty ? 'high' : 'medium';
}

export interface TopSeverity {
  severity: FlagSeverity;
  /** How many of the safety flags have that severity. */
  count: number;
}

/** The most serious severity among the safety flags with how many have it; undefined without safety flags. */
export function topSeverity(
  flags: readonly Flag[],
  rubric: Pick<Rubric, 'flagPenalties'> | undefined,
): TopSeverity | undefined {
  if (rubric === undefined) return undefined;
  const severities = safetyFlags(flags, rubric).map((flag) => flagSeverity(flag, rubric));
  const severity = severityOrder.find((candidate) => severities.includes(candidate));
  if (severity === undefined) return undefined;
  return { severity, count: severities.filter((candidate) => candidate === severity).length };
}
