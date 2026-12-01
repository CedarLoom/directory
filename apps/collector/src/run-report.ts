import { count, dateTime, kind, sourceId } from '@directory/contracts';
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

/** The run report the `collect` command prints as JSON; `validate` and `publish` read it back. */
export const runReport = z.strictObject({
  format: z.literal('directory-run-report'),
  schemaVersion: z.literal(5),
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
});

export type RunReport = z.infer<typeof runReport>;
