import { type AuditFile, contentHash, summaryText } from '@directory/contracts';
import { currentRubric } from '@directory/scoring';
import { currentAudit } from './audits.ts';
import { type AuditAnswer, type Auditor, UsageLimitError } from './claude-auditor.ts';
import type { ItemRecord } from './records.ts';
import { withSafeCharacters } from './safe-characters.ts';

export interface AuditSettings {
  auditor: Auditor;
  /** The requests at once, few enough that the subscription's usage cap holds for its other work. */
  concurrency: number;
  /** The time of an answer as an ISO date-time. */
  now: () => string;
  log: (line: string) => void;
}

/** What the audit step did: requests made, their outcomes, audits reused, reasons dropped, and why it stopped early. */
export interface AuditRun {
  asked: number;
  judged: number;
  unjudged: number;
  failed: number;
  reused: number;
  droppedReasons: number;
  stopped?: 'usage-limit' | 'failures';
}

// Failures in a row that stop the step, as the next requests would fail alike, such as when claude cannot sign in.
const maxFailuresInRow = 5;

type Judged = { audit: AuditFile; droppedReasons: number };

/** What the step reads of a record. */
type Audited = Pick<ItemRecord, 'kind' | 'id' | 'auditText'>;

/** The audit file of an answer; a reason that breaks the summary text rules is left out and its answer still counts. */
function auditOf(record: Audited, inputHash: string, answer: AuditAnswer, judgedAt: string): Judged {
  const rubric = currentRubric(record.kind);
  if (rubric.schemaVersion !== 4) throw new Error(`The ${record.kind} rubric has no judged criteria`);
  const judgment = {
    schemaVersion: 1 as const,
    kind: record.kind,
    id: record.id,
    inputHash,
    model: rubric.judged.model,
    rubricVersion: rubric.version,
    judgedAt,
  };
  if ('unjudged' in answer) return { audit: { ...judgment, unjudged: true }, droppedReasons: 0 };
  let droppedReasons = 0;
  const answers = Object.fromEntries(
    rubric.judged.criteria.map(({ id }) => {
      const given = answer.answers[id];
      if (given === undefined) throw new Error(`the answer lacks ${id}`);
      const reason = summaryText.safeParse(withSafeCharacters(given.reason));
      if (!reason.success) droppedReasons += 1;
      return [id, reason.success ? { answer: given.answer, reason: reason.data } : { answer: given.answer }];
    }),
  );
  return { audit: { ...judgment, answers }, droppedReasons };
}

/**
 * The audits of the records: a current one stays, every other record's text goes to the auditor, a few at once, and an
 * answer becomes its audit. A failed request leaves its record without one; the usage cap stops every later request.
 * Only the records' audits are returned, so the audit of an item that left the run goes with it.
 */
export async function auditRecords(
  records: readonly Audited[],
  audits: ReadonlyMap<string, AuditFile>,
  { auditor, concurrency, now, log }: AuditSettings,
): Promise<{ audits: Map<string, AuditFile>; run: AuditRun }> {
  const run: AuditRun = { asked: 0, judged: 0, unjudged: 0, failed: 0, reused: 0, droppedReasons: 0 };
  const result = new Map<string, AuditFile>();
  const queue: Audited[] = [];
  for (const record of records) {
    const current = currentAudit(record, audits);
    if (current === undefined) queue.push(record);
    else {
      result.set(`${record.kind}/${record.id}`, current);
      run.reused += 1;
    }
  }
  const total = queue.length;
  let failuresInRow = 0;
  const ask = async (record: Audited): Promise<void> => {
    const rubric = currentRubric(record.kind);
    if (rubric.schemaVersion !== 4) throw new Error(`The ${record.kind} rubric has no judged criteria`);
    const key = `${record.kind}/${record.id}`;
    run.asked += 1;
    try {
      const answer = await auditor({ kind: record.kind, judged: rubric.judged, text: record.auditText });
      const judged = auditOf(record, contentHash(record.auditText), answer, now());
      result.set(key, judged.audit);
      run.droppedReasons += judged.droppedReasons;
      if (judged.audit.unjudged === true) run.unjudged += 1;
      else run.judged += 1;
      failuresInRow = 0;
    } catch (error) {
      run.failed += 1;
      failuresInRow += 1;
      if (error instanceof UsageLimitError) run.stopped = 'usage-limit';
      else if (failuresInRow >= maxFailuresInRow) run.stopped ??= 'failures';
      log(`audit: ${key} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (run.asked % 50 === 0) log(`audit: ${run.asked} of ${total} asked`);
  };
  const worker = async (): Promise<void> => {
    const record = queue.shift();
    if (record === undefined || run.stopped !== undefined) return;
    await ask(record);
    await worker();
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { audits: result, run };
}
