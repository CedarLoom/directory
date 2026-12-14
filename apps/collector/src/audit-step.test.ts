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

function current(name: string): AuditFile {
  const { kind, id, auditText } = record(name);
  const answers = Object.fromEntries(ids.map((criterion) => [criterion, { answer: 'yes' as const }]));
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

it('keeps a current audit, asks for the others and leaves out a reason that breaks the summary text rules', async () => {
  const asked: string[] = [];
  const auditor: Auditor = ({ text }) => {
    asked.push(text);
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
    ['The text of new.'],
    [`skill/${record('kept').id}`, `skill/${record('new').id}`],
    { asked: 1, judged: 1, unjudged: 0, failed: 0, reused: 1, droppedReasons: 1 },
  ]);
  const added = audits.get(`skill/${record('new').id}`);
  expect(added !== undefined && 'answers' in added ? added.answers[ids[0] ?? ''] : undefined).toEqual({ answer: 'no' });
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
    { asked: 1, judged: 0, unjudged: 0, failed: 1, reused: 0, droppedReasons: 0, stopped: 'usage-limit' },
    [`audit: skill/${record('a').id} failed: claude answered an error 429`],
  ]);
});
