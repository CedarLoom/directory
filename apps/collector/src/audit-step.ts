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
  /** Second requests for an answer with a reason that broke the summary text rules. */
  retried: number;
  stopped?: 'usage-limit' | 'failures';
}

// Failures in a row that stop the step, as the next requests would fail alike, such as when claude cannot sign in.
const maxFailuresInRow = 5;

type Judged = { audit: AuditFile; droppedReasons: number; broken: string[] };

/** What the step reads of a record. */
type Audited = Pick<ItemRecord, 'kind' | 'id' | 'auditText'>;

const unique = (values: readonly string[]): string[] => [...new Set(values)];

/** The summary text rule an issue names, in words the model can act on. */
function ruleOf({ code, message }: { code: string; message: string }): string {
  if (code === 'too_big') return 'over 300 characters';
  if (code === 'invalid_format') return 'a character outside the allowed marks';
  return message;
}

// The rules spelled out, as version numbers, file names and words such as harmless or safety pass the first instructions.
const retryNote = (broken: readonly string[]): string =>
  [
    `The reasons of your last answer broke these rules: ${broken.join('; ')}.`,
    'Answer every criterion again. Write each reason in at most two short sentences and 300 characters, using only',
    "letters, digits, spaces and the marks , . ' ( ) - ! ? ; so no underscores, plus signs, slashes, colons or quotes;",
    'put a full stop only at the end of a sentence, so write no version number such as 2.2 and no file name such as',
    'SKILL.md; and use no word that starts with safe, trust, recommend, endors, certif, guarant, official or best, nor',
    'harmless, verified, approved, audited or popular.',
  ].join(' ');

/** The number of answers of an audit without their reason. */
const droppedIn = (audit: AuditFile): number =>
  'answers' in audit ? Object.values(audit.answers).filter(({ reason }) => reason === undefined).length : 0;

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
  if ('unjudged' in answer) return { audit: { ...judgment, unjudged: true }, droppedReasons: 0, broken: [] };
  const broken: string[] = [];
  const answers = Object.fromEntries(
    rubric.judged.criteria.map(({ id }) => {
      const given = answer.answers[id];
      if (given === undefined) throw new Error(`the answer lacks ${id}`);
      const reason = summaryText.safeParse(withSafeCharacters(given.reason));
      if (!reason.success) broken.push(`${id}: ${unique(reason.error.issues.map(ruleOf)).join(', ')}`);
      return [id, reason.success ? { answer: given.answer, reason: reason.data } : { answer: given.answer }];
    }),
  );
  return { audit: { ...judgment, answers }, droppedReasons: broken.length, broken };
}

/**
 * Asks for the audit of a record, and once more with the rules its reasons broke when the first answer drops a reason,
 * keeping the answer that drops fewer.
 */
async function judge(record: Audited, auditor: Auditor, now: () => string, run: AuditRun): Promise<Judged> {
  const rubric = currentRubric(record.kind);
  if (rubric.schemaVersion !== 4) throw new Error(`The ${record.kind} rubric has no judged criteria`);
  const request = { kind: record.kind, judged: rubric.judged, text: record.auditText };
  const inputHash = contentHash(record.auditText);
  const first = auditOf(record, inputHash, await auditor(request), now());
  if (first.droppedReasons === 0) return first;
  run.retried += 1;
  const second = auditOf(record, inputHash, await auditor({ ...request, note: retryNote(first.broken) }), now());
  return second.droppedReasons < first.droppedReasons ? second : first;
}

/** Sets the judged audit unless the current one drops no more reasons, and returns the reasons the kept one drops. */
function settle(audits: Map<string, AuditFile>, key: string, judged: Judged): number {
  const kept = audits.get(key);
  if (kept !== undefined && droppedIn(kept) <= judged.droppedReasons) return droppedIn(kept);
  audits.set(key, judged.audit);
  return judged.droppedReasons;
}

/**
 * The audits of the records: a current one with every reason stays, every other record's text goes to the auditor, a
 * few at once, and an answer becomes its audit, unless it drops more reasons than the current one. A failed request
 * leaves its record with its current audit or none; the usage cap stops every later request. Only the records' audits
 * are returned, so the audit of an item that left the run goes with it.
 */
export async function auditRecords(
  records: readonly Audited[],
  audits: ReadonlyMap<string, AuditFile>,
  { auditor, concurrency, now, log }: AuditSettings,
): Promise<{ audits: Map<string, AuditFile>; run: AuditRun }> {
  const run: AuditRun = { asked: 0, judged: 0, unjudged: 0, failed: 0, reused: 0, droppedReasons: 0, retried: 0 };
  const result = new Map<string, AuditFile>();
  const queue: Audited[] = [];
  for (const record of records) {
    const current = currentAudit(record, audits);
    if (current !== undefined) result.set(`${record.kind}/${record.id}`, current);
    if (current === undefined || droppedIn(current) > 0) queue.push(record);
    else run.reused += 1;
  }
  const total = queue.length;
  let failuresInRow = 0;
  const ask = async (record: Audited): Promise<void> => {
    const key = `${record.kind}/${record.id}`;
    run.asked += 1;
    try {
      const judged = await judge(record, auditor, now, run);
      run.droppedReasons += settle(result, key, judged);
      if ('unjudged' in judged.audit) run.unjudged += 1;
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
