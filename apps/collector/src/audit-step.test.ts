import { type AuditFile, contentHash } from '@directory/contracts';
import { currentRubric } from '@directory/scoring';
import { expect, it } from 'vitest';
import { auditRecords } from './audit-step.ts';
import { type Auditor, UsageLimitError } from './claude-auditor.ts';

const rubric = currentRubric('skill');
if (rubric.schemaVersion !== 4) throw new Error('the skill rubric has no judged criteria');
const ids = rubric.judged.criteria.map(({ id }) => id);

const record = (name: string, auditText = `The text of ${name}.`) => ({
  kind: 'skill' as const,
  id: `gh.example-org.skills.${name}`,
  auditText,
});
const now = () => '2026-12-14T10:00:00.000Z';

function current(name: string, withReasons = true): AuditFile {
  const { kind, id, auditText } = record(name);
  const answer = withReasons ? { answer: 'yes' as const, reason: 'It holds.' } : { answer: 'yes' as const };
  const answers = Object.fromEntries(ids.map((criterion) => [criterion, answer]));
  return {
    schemaVersion: 1,
    kind,
    id,
    inputHash: contentHash(auditText),
    model: 'claude-haiku-5-5',
    rubricVersion: '4.0.0',
    judgedAt: now(),
    answers,
  };
}

it('keeps a current audit, asks for the others and leaves out a reason that breaks the summary text rules twice', async () => {
  const asked: (string | undefined)[] = [];
  const auditor: Auditor = ({ text, note }) => {
    asked.push(text, note);
    return Promise.resolve({
      answers: Object.fromEntries(
        ids.map((id, index) => [id, { answer: 'no', reason: index === 0 ? 'Cut 50% of it.' : 'It repeats itself.' }]),
      ),
    });
  };
  const { audits, run } = await auditRecords(
    [record('kept'), record('new')],
    new Map([
      [`skill/${record('kept').id}`, current('kept')],
      [`skill/${record('gone').id}`, current('gone')],
    ]),
    { auditor, concurrency: 4, now, log: () => undefined },
  );
  expect([asked, [...audits.keys()], run]).toEqual([
    [
      'The text of new.',
      undefined,
      'The text of new.',
      expect.stringContaining(`broke these rules: ${ids[0]}: a character outside the allowed marks. Answer`),
    ],
    [`skill/${record('kept').id}`, `skill/${record('new').id}`],
    { asked: 1, judged: 1, unjudged: 0, failed: 0, reused: 1, droppedReasons: 1, retried: 1 },
  ]);
  const added = audits.get(`skill/${record('new').id}`);
  expect(added !== undefined && 'answers' in added ? added.answers[ids[0] ?? ''] : undefined).toEqual({ answer: 'no' });
});

it('asks again for a current audit without a reason and keeps it when the answer drops as many', async () => {
  // The first answer breaks a reason, the second, which names the rule, keeps it.
  const auditor: Auditor = ({ text, note }) =>
    Promise.resolve({
      answers: Object.fromEntries(
        ids.map((id) => [
          id,
          { answer: 'no', reason: text.includes('fixed') && note ? 'It repeats itself.' : 'See _a_.' },
        ]),
      ),
    });
  const records = [record('fixed'), record('same')];
  const { audits, run } = await auditRecords(
    records,
    new Map(records.map(({ id }) => [`skill/${id}`, current(id.split('.').at(-1) ?? '', false)])),
    { auditor, concurrency: 1, now, log: () => undefined },
  );
  const answer = (name: string) => {
    const audit = audits.get(`skill/${record(name).id}`);
    return audit !== undefined && 'answers' in audit ? audit.answers[ids[0] ?? ''] : undefined;
  };
  expect([answer('fixed'), answer('same'), run]).toEqual([
    { answer: 'no', reason: 'It repeats itself.' },
    { answer: 'yes' },
    { asked: 2, judged: 2, unjudged: 0, failed: 0, reused: 0, droppedReasons: ids.length, retried: 2 },
  ]);
});

const capped: Auditor = () => Promise.reject(new UsageLimitError('claude answered an error 429'));

it('stops asking once the usage cap answers', async () => {
  const lines: string[] = [];
  const { audits, run } = await auditRecords([record('a'), record('b'), record('c')], new Map(), {
    auditor: capped,
    concurrency: 1,
    now,
    log: (line) => lines.push(line),
  });
  expect([audits.size, run, lines]).toEqual([
    0,
    { asked: 1, judged: 0, unjudged: 0, failed: 1, reused: 0, droppedReasons: 0, retried: 0, stopped: 'usage-limit' },
    [`audit: skill/${record('a').id} failed: claude answered an error 429`],
  ]);
});
