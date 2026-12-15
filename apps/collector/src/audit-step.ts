import { type AuditFile, contentHash, summaryText } from '@directory/contracts';
import { currentRubric } from '@directory/scoring';
import { currentAudit } from './audits.ts';
import type {
  AuditAnswer,
  AuditRequest,
  AuditResults,
  AuditStop,
  AuditUsage,
  Auditor,
} from './providers/auditor/contract.ts';
import type { ItemRecord } from './records.ts';
import { withSafeCharacters } from './safe-characters.ts';

export interface AuditSettings {
  auditor: Auditor;
  /** The time of an answer as an ISO date-time. */
  now: () => string;
  log: (line: string) => void;
  /** Runs once the step's audits are written. */
  written?: () => Promise<void>;
}

/** What the audit step did: requests made, their outcomes, audits reused, reasons dropped, and why it stopped early. */
export interface AuditRun {
  asked: number;
  judged: number;
  unjudged: number;
  /** Failed requests, a failed second request among them. */
  failed: number;
  /** Current audits that stay as they were, asked again or not. */
  reused: number;
  /** The reasons missing from the audits the step returns. */
  droppedReasons: number;
  /** Second requests for an answer with a reason that broke the summary text rules. */
  retried: number;
  stopped?: AuditStop;
  startedAt: string;
  endedAt: string;
  /** The API requests of an auditor that pays per token. */
  usage?: AuditUsage;
}

type Judged = { audit: AuditFile; broken: string[] };

/** What the step reads of a record. */
type Audited = Pick<ItemRecord, 'kind' | 'id' | 'auditText'>;

const unique = (values: readonly string[]): string[] => [...new Set(values)];

const keyOf = ({ kind, id }: Audited): string => `${kind}/${id}`;

/** The summary text rule an issue names, in words the model can act on. */
function ruleOf({ code, message }: { code: string; message: string }, reason: string): string {
  if (reason.trim() === '') return 'an empty reason';
  if (code === 'too_big') return 'over 300 characters';
  if (code === 'invalid_format') return 'a character outside the allowed marks';
  return message;
}

// The rules spelled out, as version numbers, file names and words such as harmless or safety pass the first instructions.
const retryNote = (broken: readonly string[]): string =>
  [
    `The reasons of your last answer broke these rules: ${broken.join('; ')}.`,
    'Answer every criterion again. Write each reason in at most two short sentences and 300 characters, each sentence',
    "starting with a capital letter, using only letters, digits, spaces and the marks , . ' ( ) - ! ? ; so no",
    'underscores, plus signs, slashes, colons or double quotes; put a full stop only at the end of a sentence, so write',
    'no version number such as 2.2 and no file name such as SKILL.md; and use no word that starts with safe, trust,',
    'recommend, endors, certif, guarant, official or best, nor vet, vets, vetted, vetting, harmless, malware-free,',
    'top-rated, verified, approved, audited or popular.',
  ].join(' ');

/** The number of answers of an audit without their reason. */
const droppedIn = (audit: AuditFile): number =>
  'answers' in audit ? Object.values(audit.answers).filter(({ reason }) => reason === undefined).length : 0;

// An audit with answers, however many reasons it drops, beats one that judged nothing.
const cost = (audit: AuditFile): number => ('unjudged' in audit ? Number.POSITIVE_INFINITY : droppedIn(audit));

/** The audit file of an answer; a reason that breaks the summary text rules is left out and its answer still counts. */
function auditOf(record: Audited, inputHash: string, answer: AuditAnswer, judgedAt: string): Judged {
  const rubric = currentRubric(record.kind);
  if (!('judged' in rubric)) throw new Error(`The ${record.kind} rubric has no judged criteria`);
  const judgment = {
    schemaVersion: 1 as const,
    kind: record.kind,
    id: record.id,
    inputHash,
    model: rubric.judged.model,
    rubricVersion: rubric.version,
    judgedAt,
  };
  if ('unjudged' in answer) return { audit: { ...judgment, unjudged: true }, broken: [] };
  const broken: string[] = [];
  const answers = Object.fromEntries(
    rubric.judged.criteria.map(({ id }) => {
      const given = answer.answers[id];
      if (given === undefined) throw new Error(`the answer lacks ${id}`);
      const reason = summaryText.safeParse(withSafeCharacters(given.reason));
      if (!reason.success)
        broken.push(`${id}: ${unique(reason.error.issues.map((issue) => ruleOf(issue, given.reason))).join(', ')}`);
      return [id, reason.success ? { answer: given.answer, reason: reason.data } : { answer: given.answer }];
    }),
  );
  return { audit: { ...judgment, answers }, broken };
}

/** The request of a record's audit, with a note after the item on a second request. */
function requestOf(record: Audited, note?: string): AuditRequest {
  const rubric = currentRubric(record.kind);
  if (!('judged' in rubric)) throw new Error(`The ${record.kind} rubric has no judged criteria`);
  const request = { key: keyOf(record), kind: record.kind, judged: rubric.judged, text: record.auditText };
  return note === undefined ? request : { ...request, note };
}

/** Sets the audit unless the one already set costs no more, so a judged audit never gives way to an unjudged one. */
function settle(audits: Map<string, AuditFile>, key: string, audit: AuditFile): void {
  const kept = audits.get(key);
  if (kept === undefined || cost(audit) < cost(kept)) audits.set(key, audit);
}

/** The records to ask for: each without a current audit or whose current one lacks a reason; sets each current one. */
function toAsk(records: readonly Audited[], audits: ReadonlyMap<string, AuditFile>, result: Map<string, AuditFile>) {
  return records.filter((record) => {
    const current = currentAudit(record, audits);
    if (current !== undefined) result.set(keyOf(record), current);
    return current === undefined || droppedIn(current) > 0;
  });
}

/**
 * The audits of the records: a current one with every reason stays, every other record's text goes to the auditor,
 * and an answer becomes its audit unless the current one drops no more reasons. An answer that drops a reason is asked
 * for once more with the rules it broke, and the second answer counts when it drops fewer. A failed request leaves its
 * record with the audit it had; once the auditor stops, nothing more is asked. Only the records' audits are returned,
 * so the audit of an item that left the run goes with it.
 */
export async function auditRecords(
  records: readonly Audited[],
  audits: ReadonlyMap<string, AuditFile>,
  { auditor, now, log }: AuditSettings,
): Promise<{ audits: Map<string, AuditFile>; run: AuditRun }> {
  const counts = { asked: 0, judged: 0, unjudged: 0, failed: 0, reused: 0, droppedReasons: 0, retried: 0 };
  const run: AuditRun = { ...counts, startedAt: now(), endedAt: '' };
  const result = new Map<string, AuditFile>();
  const queue = toAsk(records, audits, result);
  const current = new Map(result);
  /** Settles each answer of a round and returns the records whose answer broke a rule, with the rules it broke. */
  const settleRound = (asked: readonly Audited[], answers: AuditResults): [Audited, string[]][] => {
    if (answers.stopped !== undefined) run.stopped = answers.stopped;
    if (answers.usage !== undefined)
      run.usage = { api: answers.usage.api, requests: [...(run.usage?.requests ?? []), ...answers.usage.requests] };
    return asked.flatMap((record): [Audited, string[]][] => {
      const key = keyOf(record);
      const answer = answers.results.get(key);
      if (answer === undefined) return [];
      if (answer instanceof Error) {
        run.failed += 1;
        log(`audit: ${key} failed: ${answer.message}`);
        return [];
      }
      const judged = auditOf(record, contentHash(record.auditText), answer, now());
      settle(result, key, judged.audit);
      return judged.broken.length === 0 ? [] : [[record, judged.broken]];
    });
  };
  const first = await auditor(queue.map((record) => requestOf(record)));
  run.asked = first.results.size;
  for (const answer of first.results.values())
    if (!(answer instanceof Error)) run['unjudged' in answer ? 'unjudged' : 'judged'] += 1;
  const broken = settleRound(queue, first);
  if (run.stopped === undefined && broken.length > 0) {
    run.retried = broken.length;
    const second = await auditor(broken.map(([record, rules]) => requestOf(record, retryNote(rules))));
    settleRound(
      broken.map(([record]) => record),
      second,
    );
  }
  run.reused = [...current].filter(([key, audit]) => result.get(key) === audit).length;
  run.droppedReasons = [...result.values()].reduce((count, audit) => count + droppedIn(audit), 0);
  run.endedAt = now();
  return { audits: result, run };
}
