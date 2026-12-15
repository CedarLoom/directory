import { type AuditRunFile, auditRunFile } from '@directory/contracts';
import { currentRubric } from '@directory/scoring';
import type { AuditRun } from './audit-step.ts';
import type { AuditUsage, RequestUsage } from './providers/auditor/contract.ts';

/** The date of the price list below. */
const pricesAsOf = '2026-12-15';

/**
 * Standard Claude API prices in US dollars per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing
 * as of `pricesAsOf`. A cache write is priced as a 1-hour one, the lifetime the batch requests ask for. A model the
 * table lacks stops the record, so a new rubric model comes with its prices.
 */
const prices: Readonly<Record<string, Record<'input' | 'cacheWrite' | 'cachedInput' | 'output', number>>> = {
  // shortcut: prompts over 100,000 tokens cost more on Haiku 5.5, which an audit never reaches as the rubric cuts its text to 100 KB; add the tier if the cap rises.
  'claude-haiku-5-5': { input: 0.1, cacheWrite: 0.2, cachedInput: 0.01, output: 0.5 },
};

// The Batch API halves every token price.
const batchShare = 0.5;

const dollars = (value: number): number => Math.round(value * 1e6) / 1e6;

function standardCost(requests: readonly RequestUsage[]): number {
  return requests.reduce((total, { model, input, cacheWrite, cachedInput, output }) => {
    const price = prices[model];
    if (price === undefined) throw new Error(`No API price for ${model}`);
    const cost =
      input * price.input + cacheWrite * price.cacheWrite + cachedInput * price.cachedInput + output * price.output;
    return total + cost / 1e6;
  }, 0);
}

const sum = (requests: readonly RequestUsage[], pick: (request: RequestUsage) => number): number =>
  requests.reduce((total, request) => total + pick(request), 0);

const outcomes = (requests: readonly RequestUsage[]) => ({
  succeeded: requests.filter(({ outcome }) => outcome === 'succeeded').length,
  errored: requests.filter(({ outcome }) => outcome === 'errored').length,
  expired: requests.filter(({ outcome }) => outcome === 'expired').length,
  canceled: requests.filter(({ outcome }) => outcome === 'canceled').length,
});

/** What an audit pass through the API asked and cost: counts, tokens and prices, with no identifier. */
export function auditRunRecord(run: AuditRun & { usage: AuditUsage }): AuditRunFile {
  const { requests, api } = run.usage;
  const standard = standardCost(requests);
  return auditRunFile.parse({
    schemaVersion: 1,
    api,
    rubrics: (['plugin', 'skill'] as const).flatMap((kind) => {
      const rubric = currentRubric(kind);
      if (!('judged' in rubric)) return [];
      return [{ kind, version: rubric.version, model: rubric.judged.model, effort: rubric.judged.effort }];
    }),
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    wallSeconds: Math.round((Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000),
    items: { asked: run.asked, retried: run.retried, droppedReasons: run.droppedReasons },
    requests: outcomes(requests),
    tokens: {
      input: sum(requests, ({ input }) => input),
      cacheWrite: sum(requests, ({ cacheWrite }) => cacheWrite),
      cachedInput: sum(requests, ({ cachedInput }) => cachedInput),
      output: sum(requests, ({ output }) => output),
      thinking: sum(requests, ({ thinking }) => thinking),
    },
    costUsd: dollars(api === 'batch' ? standard * batchShare : standard),
    standardCostUsd: dollars(standard),
    pricesAsOf,
  });
}

/** The record's path in the audits folder, named by when the pass started. */
export const auditRunPath = ({ startedAt }: AuditRunFile): string =>
  `runs/${startedAt.replaceAll(':', '-').replace(/\.\d+Z$/, 'Z')}-all.json`;
