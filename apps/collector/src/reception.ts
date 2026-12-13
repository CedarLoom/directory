import type { RepositoryFacts } from './repository-facts.ts';

/** Rounds counts above 99 to two significant digits so minor daily shifts do not churn stored records. */
export function quantizeCount(value: number): number {
  const n = Math.max(0, Math.round(value));
  if (n < 100) return n;
  const step = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / step) * step;
}

export interface SentimentInputs {
  openIssues: number;
  closedIssues: number;
  positiveReactions: number;
  negativeReactions: number;
}

/**
 * Deterministic 0..1 user reception index combining Laplace-smoothed GitHub reaction balance and issue resolution rate.
 * Repositories with no reactions and no issues score at the exact 0.5 neutral midpoint.
 */
export function sentimentScore({
  openIssues,
  closedIssues,
  positiveReactions,
  negativeReactions,
}: SentimentInputs): number {
  const reactions = (positiveReactions + 2) / (positiveReactions + negativeReactions + 4);
  const issues = (closedIssues + 5) / (openIssues + closedIssues + 10);
  // Quantize to 0.05 steps so one new issue or reaction does not rewrite the record every day.
  return Math.round((0.5 * reactions + 0.5 * issues) * 20) / 20;
}

/** The reception signals stored on every item record; a star loss over 30 days counts as no gain. */
export function receptionSignals(
  facts: RepositoryFacts,
  listedInCount: number,
  { starTrend = 0, starsGained30d = 0 }: { starTrend?: number | undefined; starsGained30d?: number | undefined },
): Record<'stars' | 'starTrend' | 'starsGained30d' | 'adoption' | 'sentiment', number> {
  return {
    stars: quantizeCount(facts.stars),
    starTrend,
    starsGained30d: quantizeCount(starsGained30d),
    // Forks reflect hands-on reuse; independent catalog listings add peer curation weight.
    adoption: quantizeCount((facts.forks ?? 0) + listedInCount * 10),
    sentiment: sentimentScore({
      openIssues: facts.openIssues ?? 0,
      closedIssues: facts.closedIssues ?? 0,
      positiveReactions: facts.positiveReactions ?? 0,
      negativeReactions: facts.negativeReactions ?? 0,
    }),
  };
}
