import { mkdtempDisposable, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { BatchCreateParams } from '@anthropic-ai/sdk/resources/messages/batches';
import { currentRubric } from '@directory/scoring';
import { expect, it } from 'vitest';
import { anthropicBatchAuditor, type BatchClient, type BatchResult } from './anthropic-batch.ts';
import { claudeCliAuditor } from './claude-cli.ts';
import type { AuditRequest } from './contract.ts';

const rubric = currentRubric('skill');
if (!('judged' in rubric)) throw new Error('the skill rubric has no judged criteria');
const { judged } = rubric;

const request = (name: string, note?: string): AuditRequest => ({
  key: `skill/${name}`,
  kind: 'skill',
  judged,
  text: `The text of ${name}.`,
  ...(note === undefined ? {} : { note }),
});
const answers = Object.fromEntries(judged.criteria.map(({ id }) => [id, { answer: 'no', reason: 'It repeats.' }]));

const succeeded = (model = 'claude-haiku-5-5'): BatchResult => ({
  type: 'succeeded',
  message: {
    model,
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify({ judgeable: true, answers }), citations: null }],
    usage: {
      input_tokens: 900,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 600,
      output_tokens: 200,
      output_tokens_details: { thinking_tokens: 120 },
    },
  },
});
const errored: BatchResult = {
  type: 'errored',
  error: { type: 'error', request_id: null, error: { type: 'overloaded_error', message: 'Overloaded' } },
};

/** A batch client that answers the batches it is given by custom id and counts the status reads before each ends. */
function fakeClient(answer: (batch: number, customId: string) => BatchResult) {
  const sent: BatchCreateParams[] = [];
  const reads: string[] = [];
  const batches: BatchClient = {
    create: (params) => {
      sent.push(params);
      return Promise.resolve({ id: `msgbatch_${sent.length}` });
    },
    retrieve: (id) => {
      reads.push(id);
      return Promise.resolve({ processing_status: reads.length % 2 === 0 ? 'ended' : 'in_progress' });
    },
    results: (id) => {
      const batch = Number(id.split('_')[1]);
      const lines = (sent[batch - 1]?.requests ?? []).map(({ custom_id: customId }) => ({
        custom_id: customId,
        result: answer(batch, customId),
      }));
      return Promise.resolve(
        (async function* () {
          yield* lines;
        })(),
      );
    },
  };
  return { batches, sent, reads };
}

const temporary = () => mkdtempDisposable(join(tmpdir(), 'audit-batches-'));

function auditorWith(batches: BatchClient, folder: string) {
  const stateFile = join(folder, 'batches.json');
  const lines: string[] = [];
  const settings = { batches, stateFile, wait: () => Promise.resolve(), log: (line: string) => lines.push(line) };
  return { stateFile, lines, settings, ...anthropicBatchAuditor(settings) };
}

it('sends the prompt, input and answer schema of the claude-cli path at the rubric model and effort', async () => {
  const cli: { args: readonly string[]; input: string }[] = [];
  await claudeCliAuditor(
    (args, input) => {
      cli.push({ args, input });
      return Promise.resolve('{}');
    },
    { concurrency: 1, log: () => undefined },
  )([request('a', 'Answer again.')]);
  const { batches, sent } = fakeClient(() => succeeded());
  await using folder = await temporary();
  const setup = auditorWith(batches, folder.path);
  await setup.auditor([request('a', 'Answer again.')]);
  const args = cli[0]?.args ?? [];
  const flag = (name: string) => args[args.indexOf(name) + 1] ?? '';
  expect(sent[0]?.requests[0]?.params).toEqual({
    model: flag('--model'),
    max_tokens: 16_000,
    system: [{ type: 'text', text: flag('--system-prompt'), cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages: [{ role: 'user', content: cli[0]?.input }],
    output_config: {
      effort: flag('--effort'),
      format: { type: 'json_schema', schema: JSON.parse(flag('--json-schema')) },
    },
  });
});

it('waits for each batch, maps its results and sends the errored requests once more in a new batch', async () => {
  const outcomes: Record<string, BatchResult> = {
    r0: succeeded(),
    r1: errored,
    r2: { type: 'expired' },
    r3: { type: 'canceled' },
    r4: succeeded('claude-sonnet-5-5'),
  };
  const { batches, sent, reads } = fakeClient((batch, customId) =>
    batch === 1 ? (outcomes[customId] ?? errored) : succeeded(),
  );
  await using folder = await temporary();
  const setup = auditorWith(batches, folder.path);
  const { results, stopped, usage } = await setup.auditor(['a', 'b', 'c', 'd', 'e'].map((name) => request(name)));
  const shown = (key: string) => {
    const result = results.get(key);
    return result instanceof Error ? result.message : result;
  };
  expect([
    ['a', 'b', 'c', 'd', 'e'].map((name) => shown(`skill/${name}`)),
    stopped,
    usage?.requests.map(({ outcome, thinking }) => [outcome, thinking]),
    sent.map(({ requests }) => requests.map(({ params }) => params.messages[0]?.content)),
    reads,
  ]).toEqual([
    [
      { answers },
      { answers },
      'the batch request expired',
      'the batch request canceled',
      'the API answered with claude-sonnet-5-5',
    ],
    undefined,
    [
      ['succeeded', 120],
      ['errored', 0],
      ['expired', 0],
      ['canceled', 0],
      ['succeeded', 120],
      ['succeeded', 120],
    ],
    [
      ['a', 'b', 'c', 'd', 'e'].map((name) => `<item kind="skill">\nThe text of ${name}.\n</item>`),
      ['<item kind="skill">\nThe text of b.\n</item>'],
    ],
    ['msgbatch_1', 'msgbatch_1', 'msgbatch_2', 'msgbatch_2'],
  ]);
});

it('keeps the batches of a call that ended until they are forgotten after the audits are written', async () => {
  const { batches } = fakeClient((batch, customId) => (batch === 1 && customId === 'r1' ? errored : succeeded()));
  await using folder = await temporary();
  const setup = auditorWith(batches, folder.path);
  await setup.auditor([request('a'), request('b')]);
  const kept = Object.values(JSON.parse(await readFile(setup.stateFile, 'utf8')));
  await setup.forget();
  expect([kept, await readFile(setup.stateFile, 'utf8')]).toEqual([['msgbatch_1', 'msgbatch_2'], '{}']);
});

it('resumes the batch a stopped run sent for the same requests instead of sending it again', async () => {
  const { batches, sent } = fakeClient(() => succeeded());
  await using folder = await temporary();
  const setup = auditorWith(
    { ...batches, retrieve: () => Promise.reject(new Error('Connection error.')) },
    folder.path,
  );
  const requests = [request('a'), request('b')];
  const stoppedRun = await setup.auditor(requests);
  await setup.forget();
  const resumed = await anthropicBatchAuditor({ ...setup.settings, batches }).auditor(requests);
  expect([stoppedRun, sent.length, [...resumed.results.keys()], setup.lines]).toEqual([
    { results: new Map(), stopped: 'failures' },
    1,
    ['skill/a', 'skill/b'],
    [
      'audit: batch sent with 2 requests',
      'audit: the batch failed: Connection error.',
      'audit: batch of 2 requests resumed',
    ],
  ]);
});
