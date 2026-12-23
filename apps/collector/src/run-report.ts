import { auditRunFile, count, dateTime, itemId, recordKind, summaryModel } from '@directory/contracts';
import { z } from 'zod';
import { instructionFlags } from './item-signals.ts';
import { lineFlags } from './skill-safety.ts';

const byKind = z.record(recordKind, count);

/** What the summary step did in the run. */
const summaryRun = z.strictObject({
  model: summaryModel,
  /** Items sent to the model; the retries of a request are not counted. */
  calls: count,
  /** Summaries written in this run. */
  generated: count,
  /** Of those, the summaries of items whose record of the last run held none, new items included. */
  gained: count,
  /** Summaries of the last run whose source texts and prompt are unchanged. */
  reused: count,
  /**
   * Summaries of the last run kept unchecked: for unchanged source texts past the call cap or after a refused or
   * failed request, and every one without an API key.
   */
  kept: count,
  /**
   * Items whose answer, in this run or for the same source texts and model in an earlier one, was blocked, cut, empty or
   * failed the summary contract; they get no summary.
   */
  dropped: count,
  /**
   * Contract drops of this run per failed rule (the zod issue messages of `summaryText`); an answer that breaks several
   * rules adds one to each, and remembered drops of earlier runs and non-contract drops are not in this map.
   */
  droppedByRule: z.record(z.string().min(1), count),
  /** Source texts cut to the input cap before they were sent. */
  truncated: count,
  /**
   * Why no further request was sent: no API key, the call cap was reached, the time budget was spent, the model's rate
   * limit refused one (429) or the API answered another error status, timed out, failed or gave an answer of an unknown
   * shape.
   */
  stopped: z.enum(['no-api-key', 'call-cap', 'time-budget', 'rate-limit', 'api-error']).optional(),
  /** The HTTP status of the answer that stopped the step; absent when no answer came. */
  status: z.int().min(100).max(599).optional(),
});

const lineFlag = z.enum(lineFlags);

/** What the line checks of skills and of the skill, agent and command files of plugins found, for a hand check of each flag. */
export const lineFlagRun = z.strictObject({
  /** Items each flag was raised for. */
  counts: z.record(lineFlag, count),
  /** Per flagged item and flag, the first match: the file in the item folder and its line number, but not its text. */
  flagged: z.array(
    z.strictObject({
      id: itemId,
      flag: lineFlag,
      file: z.string().min(1),
      line: z.int().min(1),
    }),
  ),
});

/** The run report the `collect` command prints as JSON; `validate` and `publish` read it back. */
export const runReport = z.strictObject({
  format: z.literal('directory-run-report'),
  schemaVersion: z.literal(17),
  /** The run's start; its date is the run date. */
  runAt: dateTime,
  /** Requests to GitHub and skills.sh, retries included. */
  requests: count,
  refused: count,
  excluded: count,
  /** Candidates the sources and inspections named, after exclusions. */
  discovered: byKind,
  /** Records built. */
  items: byKind,
  summaries: summaryRun,
  /** What the run read of skills.sh; a failed read keeps the last published figures. */
  skillsSh: z.strictObject({
    /** Skills the front page listed. */
    entries: count,
    /** Why the front page could not be read; absent when it was. */
    unread: z.string().min(1).optional(),
    /** Repository pages that could not be read. */
    unreadPages: count,
  }),
  lineFlags: lineFlagRun,
  /** Plugins each flag of the checks of a skill's instruction text was raised for. */
  pluginFlags: z.record(z.enum(instructionFlags), count),
  /** The newest pass record from `audits/runs/`, carried into the data folder as `audit-run.json`. */
  auditRun: auditRunFile.optional(),
});

export type RunReport = z.infer<typeof runReport>;
