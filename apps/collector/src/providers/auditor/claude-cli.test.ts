import { currentRubric } from '@directory/scoring';
import { describe, expect, it } from 'vitest';
import { claudeCliAuditor, type RunClaude } from './claude-cli.ts';

const rubric = currentRubric('skill');
if (!('judged' in rubric)) throw new Error('the skill rubric has no judged criteria');
const { judged } = rubric;

const answers = Object.fromEntries(
  judged.criteria.map(({ id }) => [id, { answer: 'partly', reason: 'Some sections repeat.' }]),
);
const output = (fields: Record<string, unknown>) =>
  JSON.stringify({ is_error: false, modelUsage: { 'claude-haiku-5-5': {} }, ...fields });

const auditor = (run: RunClaude) => claudeCliAuditor(run, { concurrency: 1, log: () => undefined });

function audit(answer: string, note?: string) {
  const calls: { args: readonly string[]; input: string }[] = [];
  const run: RunClaude = (args, input) => {
    calls.push({ args, input });
    return Promise.resolve(answer);
  };
  const request = { key: 'skill/a', kind: 'skill' as const, judged, text: 'Do the task.' };
  const result = auditor(run)([note === undefined ? request : { ...request, note }]).then(({ results }) => {
    const answered = results.get('skill/a');
    if (answered instanceof Error) throw answered;
    return answered;
  });
  return { calls, result };
}

const capped: RunClaude = () => Promise.resolve(output({ is_error: true, result: 'Claude AI usage limit reached' }));

describe('claudeCliAuditor', () => {
  it('asks the rubric model at its effort with no tools and returns the answers', async () => {
    const { calls, result } = audit(output({ structured_output: { judgeable: true, answers } }));
    expect(await result).toEqual({ answers });
    const [call] = calls;
    expect([call?.args.slice(0, 5), call?.args.includes('--safe-mode'), call?.input]).toEqual([
      ['-p', '--model', 'claude-haiku-5-5', '--effort', 'medium'],
      true,
      '<item kind="skill">\nDo the task.\n</item>',
    ]);
  });

  it('gives the note of a second request after the item', async () => {
    const { calls, result } = audit(output({ structured_output: { judgeable: true, answers } }), 'Answer again.');
    await result;
    expect(calls[0]?.input).toBe('<item kind="skill">\nDo the task.\n</item>\nAnswer again.');
  });

  it('returns unjudged when the model cannot judge the text', async () =>
    expect(await audit(output({ structured_output: { judgeable: false, answers } })).result).toEqual({
      unjudged: true,
    }));

  it('stops asking once the subscription cap answers', async () => {
    const requests = ['a', 'b'].map((name) => ({ key: `skill/${name}`, kind: 'skill' as const, judged, text: name }));
    const { results, stopped } = await auditor(capped)(requests);
    expect([[...results.keys()], stopped]).toEqual([['skill/a'], 'usage-limit']);
  });

  it('refuses an answer of another model', async () =>
    expect(
      audit(output({ modelUsage: { 'claude-sonnet-5-5': {} }, structured_output: { judgeable: true, answers } }))
        .result,
    ).rejects.toThrow('claude answered with claude-sonnet-5-5'));
});
