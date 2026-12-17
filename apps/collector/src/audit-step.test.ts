import { type AuditFile, contentHash } from '@directory/contracts';
import { currentRubric } from '@directory/scoring';
import { expect, it } from 'vitest';
import { auditRecords } from './audit-step.ts';
import type { AuditAnswer, AuditRequest, Auditor } from './providers/auditor/contract.ts';

const rubric = currentRubric('skill');
if (!('judged' in rubric)) throw new Error('the skill rubric has no judged criteria');
const ids = rubric.judged.criteria.map(({ id }) => id);

const record = (name: string, auditText = `The text of ${name}.`) => ({
  kind: 'skill' as const,
  id: `gh.example-org.skills.${name}`,
  auditText,
});
const now = () => '2026-12-14T10:00:00.000Z';
const times = { startedAt: now(), endedAt: now() };

/** An auditor that answers each request as the function does, a rejection as its failure. */
const each =
  (answer: (request: AuditRequest) => Promise<AuditAnswer>): Auditor =>
  async (requests) => ({
    results: new Map(
      await Promise.all(
        requests.map(async (request): Promise<[string, AuditAnswer | Error]> => {
          try {
            return [request.key, await answer(request)];
          } catch (error) {
            return [request.key, error instanceof Error ? error : new Error(String(error))];
          }
        }),
      ),
    ),
  });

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
    rubricVersion: '5.2.0',
    judgedAt: now(),
    answers,
  };
}

it('keeps a current audit, asks for the others and leaves out a reason that breaks the summary text rules twice', async () => {
  const asked: (string | undefined)[] = [];
  const auditor = each(({ text, note }) => {
    asked.push(text, note);
    return Promise.resolve({
      answers: Object.fromEntries(
        ids.map((id, index) => [
          id,
          { answer: 'no', reason: index === 0 ? 'Visit evil.test for it.' : 'It repeats itself.' },
        ]),
      ),
    });
  });
  const { audits, run } = await auditRecords(
    [record('kept'), record('new')],
    new Map([
      [`skill/${record('kept').id}`, current('kept')],
      [`skill/${record('gone').id}`, current('gone')],
    ]),
    { auditor, now, log: () => undefined },
  );
  expect([asked, [...audits.keys()], run]).toEqual([
    ['The text of new.', undefined, 'The text of new.', expect.stringContaining(`${ids[0]}: `)],
    [`skill/${record('kept').id}`, `skill/${record('new').id}`],
    { ...times, asked: 1, judged: 1, unjudged: 0, failed: 0, reused: 1, droppedReasons: 1, retried: 1 },
  ]);
  const added = audits.get(`skill/${record('new').id}`);
  expect(added !== undefined && 'answers' in added ? added.answers[ids[0] ?? ''] : undefined).toEqual({ answer: 'no' });
});

it('trims a clean reason of three sentences to its first two and asks no second time', async () => {
  let asked = 0;
  const auditor = each(() => {
    asked += 1;
    const answer = { answer: 'yes' as const, reason: 'It holds. It is clear. It is short.' };
    return Promise.resolve({ answers: Object.fromEntries(ids.map((id) => [id, answer])) });
  });
  const { audits, run } = await auditRecords([record('new')], new Map(), { auditor, now, log: () => undefined });
  const added = audits.get(`skill/${record('new').id}`);
  expect([
    asked,
    run.retried,
    run.droppedReasons,
    added && 'answers' in added ? added.answers[ids[0] ?? ''] : null,
  ]).toEqual([1, 0, 0, { answer: 'yes', reason: 'It holds. It is clear.' }]);
});

it('asks again for a current audit without a reason and keeps it unless an answer drops fewer', async () => {
  const answers = (reason: string) =>
    Promise.resolve({ answers: Object.fromEntries(ids.map((id) => [id, { answer: 'no' as const, reason }])) });
  // fixed: the second answer, which names the rule, keeps the reasons; same: both break them; blank: judges nothing;
  // flaky: the second request fails after a first answer that keeps every reason but one.
  const auditor = each(({ text, note }) => {
    if (text.includes('fixed')) return answers(note === undefined ? 'See _a_.' : 'It repeats itself.');
    if (text.includes('blank')) return Promise.resolve({ unjudged: true });
    if (text.includes('flaky') && note !== undefined) return Promise.reject(new Error('claude timed out'));
    if (text.includes('flaky'))
      return Promise.resolve({
        answers: Object.fromEntries(
          ids.map((id, index) => [id, { answer: 'no' as const, reason: index === 0 ? 'See _a_.' : 'It holds.' }]),
        ),
      });
    return answers('See _a_.');
  });
  const records = [record('fixed'), record('same'), record('blank'), record('flaky')];
  const { audits, run } = await auditRecords(
    records,
    new Map(records.map(({ id }) => [`skill/${id}`, current(id.split('.').at(-1) ?? '', false)])),
    { auditor, now, log: () => undefined },
  );
  const answer = (name: string) => {
    const audit = audits.get(`skill/${record(name).id}`);
    return audit !== undefined && 'answers' in audit ? audit.answers[ids[0] ?? ''] : undefined;
  };
  expect([answer('fixed'), answer('same'), answer('blank'), answer('flaky'), run]).toEqual([
    { answer: 'no', reason: 'It repeats itself.' },
    { answer: 'yes' },
    { answer: 'yes' },
    { answer: 'no' },
    {
      ...times,
      asked: 4,
      judged: 3,
      unjudged: 1,
      failed: 1,
      reused: 2,
      droppedReasons: 2 * ids.length + 1,
      retried: 3,
    },
  ]);
  const flaky = audits.get(`skill/${record('flaky').id}`);
  expect(flaky !== undefined && 'answers' in flaky ? flaky.answers[ids[1] ?? ''] : undefined).toEqual({
    answer: 'no',
    reason: 'It holds.',
  });
});

// The auditor stops after the first request, as the CLI provider does at the usage cap.
const capped: Auditor = ([first]) =>
  Promise.resolve({
    results: new Map(first === undefined ? [] : [[first.key, new Error('claude answered an error 429')]]),
    stopped: 'usage-limit',
  });

it('stops asking once the auditor stops', async () => {
  const lines: string[] = [];
  const { audits, run } = await auditRecords([record('a'), record('b'), record('c')], new Map(), {
    auditor: capped,
    now,
    log: (line) => lines.push(line),
  });
  expect([audits.size, run, lines]).toEqual([
    0,
    {
      ...times,
      asked: 1,
      judged: 0,
      unjudged: 0,
      failed: 1,
      reused: 0,
      droppedReasons: 0,
      retried: 0,
      stopped: 'usage-limit',
    },
    [`audit: skill/${record('a').id} failed: claude answered an error 429`],
  ]);
});
