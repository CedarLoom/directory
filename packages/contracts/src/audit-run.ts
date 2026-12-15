import { z } from 'zod';
import { count, dateTime, semver } from './fields.ts';
import { judgedEffort } from './rubric.ts';
import { summaryModel } from './summary.ts';

const dollars = z.number().nonnegative();

/**
 * `audits/runs/<started>-all.json` and `audit-run.json` in the data folder: what one audit pass through the API asked
 * and cost. It holds counts, tokens and prices only: no batch, request, account or workspace id, no name and no path.
 */
export const auditRunFile = z.strictObject({
  schemaVersion: z.literal(1),
  api: z.enum(['batch', 'standard']).describe('The API the requests went through, which sets their price.'),
  rubrics: z
    .array(
      z.strictObject({
        kind: z.enum(['skill', 'plugin']),
        version: semver,
        model: summaryModel.describe('The model that judged, as its API names it.'),
        effort: judgedEffort,
      }),
    )
    .describe('The rubric whose judged criteria the pass asked for, for each kind it audited.'),
  startedAt: dateTime,
  endedAt: dateTime,
  wallSeconds: count,
  items: z
    .strictObject({
      asked: count.describe('Items asked for an audit.'),
      retried: count.describe('Items asked once more as a reason of their answer broke the summary text rules.'),
      droppedReasons: count.describe('Reasons missing from the audits after the pass.'),
    })
    .describe('What the pass did with the items.'),
  requests: z
    .strictObject({ succeeded: count, errored: count, expired: count, canceled: count })
    .describe('The outcome of every API request, an errored one that was sent again counted each time.'),
  tokens: z
    .strictObject({
      input: count.describe('Input tokens read without the cache.'),
      cacheWrite: count.describe('Input tokens written to the cache.'),
      cachedInput: count.describe('Input tokens read from the cache.'),
      output: count.describe('Output tokens, thinking tokens included.'),
      thinking: count.describe('Output tokens the model spent thinking.'),
    })
    .describe('The tokens of every request the API answered.'),
  costUsd: dollars.describe('The price of the tokens in US dollars at the prices of the API used.'),
  standardCostUsd: dollars.describe('The price of the same tokens at standard API prices.'),
  pricesAsOf: z.iso.date().describe('The date of the price list the costs use.'),
});

export type AuditRunFile = z.infer<typeof auditRunFile>;
