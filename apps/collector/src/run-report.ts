import { count, dateTime, kind, sourceId, summaryModel } from '@directory/contracts';
import { z } from 'zod';

/** How an adapter with a client of its own read its source. */
const sourceRead = z.strictObject({
  id: sourceId,
  /** Items without a GitHub repository to rank them by; they get no record. */
  withoutRepository: count,
  /** Requests sent to this source, which has a client of its own. */
  requests: count,
});

export type SourceRead = z.infer<typeof sourceRead>;

const byKind = z.record(kind, count);

/** What the summary step did in the run. */
const summaryRun = z.strictObject({
  model: summaryModel,
  /** Requests sent to the model. */
  calls: count,
  /** Summaries written in this run. */
  generated: count,
  /** Summaries of the last run whose source text and model are unchanged. */
  reused: count,
  /** Summaries of the last run kept unchecked, without an API key, past the call cap or after a rate limit. */
  kept: count,
  /** Items whose answer was blocked, cut, empty or failed the summary contract; they get no summary. */
  dropped: count,
  /** Source texts cut to the input cap before they were sent. */
  truncated: count,
  /** Why no further request was sent: no API key, the call cap was reached or the model's rate limit refused one. */
  stopped: z.enum(['no-api-key', 'call-cap', 'rate-limit']).optional(),
});

/** The run report the `collect` command prints as JSON; `validate` and `publish` read it back. */
export const runReport = z.strictObject({
  format: z.literal('directory-run-report'),
  schemaVersion: z.literal(6),
  /** The run's start; its date is the run date. */
  runAt: dateTime,
  /** Requests to GitHub and the MCP Registry, retries included. */
  requests: count,
  refused: count,
  excluded: count,
  /** Candidates the sources and inspections named, after exclusions. */
  discovered: byKind,
  /** Records built. */
  items: byKind,
  /** How each source with a client of its own was read. */
  sources: z.array(sourceRead),
  summaries: summaryRun,
});

export type RunReport = z.infer<typeof runReport>;
