import { expect, it } from 'vitest';
import { claudeSummaryModel } from './claude-summary-model.ts';
import { SummaryApiError, type SummaryRequest } from './item-summaries.ts';

const apiKey = 'test-anthropic-key-0123456789';
const request: SummaryRequest = {
  model: 'claude-haiku-5-5',
  system: 'Describe the item.',
  prompt: 'The plugin lint and its README:\n<source>\nRuns ESLint.\n</source>',
  maxTokens: 200,
};

interface Sent {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  at: number;
}

/** The Claude model over a fetch that answers or throws with `responses` in turn and a clock whose sleeps end at once. */
function claude(...responses: (Response | Error)[]) {
  const clock = { time: 0, now: () => clock.time, sleep: async (ms: number) => void (clock.time += ms) };
  const sent: Sent[] = [];
  const lines: string[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: input instanceof Request ? input.url : input.toString(),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(typeof init?.body === 'string' ? init.body : 'null'),
      at: clock.time,
    });
    const response = responses.shift();
    if (response === undefined) throw new Error('No response left.');
    if (response instanceof Error) throw response;
    return response;
  };
  const generate = claudeSummaryModel({ apiKey, fetch, clock, log: (line) => lines.push(line) });
  return { generate, sent, lines };
}

function answer(body: object): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

function finished(stopReason: string, text = 'Runs ESLint on each edited file.', stopDetails: object | null = null) {
  return answer({ content: [{ type: 'text', text }], stop_reason: stopReason, stop_details: stopDetails });
}

it('sends the key in the x-api-key header and never in the URL or the log', async () => {
  const { generate, sent, lines } = claude(finished('end_turn'));
  await generate(request);
  expect({
    url: sent[0]?.url,
    key: sent[0]?.headers['x-api-key'],
    version: sent[0]?.headers['anthropic-version'],
    body: sent[0]?.body,
    keyInLog: lines.some((line) => line.includes(apiKey)),
  }).toEqual({
    url: 'https://api.anthropic.com/v1/messages',
    key: 'test-anthropic-key-0123456789',
    version: '2026-10-21',
    body: {
      model: 'claude-haiku-5-5',
      max_tokens: 200,
      system: 'Describe the item.',
      messages: [{ role: 'user', content: 'The plugin lint and its README:\n<source>\nRuns ESLint.\n</source>' }],
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    },
    keyInLog: false,
  });
});

/** An error answer as the Claude API sends it. */
function failed(status: number, type: string, headers: Record<string, string> = {}): Response {
  const error = { type: 'error', error: { type, message: 'Quoted text of the request body' } };
  return new Response(JSON.stringify(error), { status, headers: { 'content-type': 'application/json', ...headers } });
}

const timeout = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

it.each([
  [429, 'rate_limit_error'],
  [529, 'overloaded_error'],
])('retries a %i after the delay its retry-after header asks for', async (status, type) => {
  const { generate, sent } = claude(failed(status, type, { 'retry-after': '37' }), finished('end_turn'));
  expect(await generate(request)).toEqual({ text: 'Runs ESLint on each edited file.' });
  expect(sent.map(({ at }) => at)).toEqual([0, 37_000]);
});

it('names the error type that stops the step, never the message', async () => {
  const { generate } = claude(failed(429, 'rate_limit_error', { 'retry-after': '3600' }));
  const error = await generate(request).catch((thrown: unknown) => thrown);
  expect(error instanceof SummaryApiError && [error.message, error.status]).toEqual([
    'POST Claude API claude-haiku-5-5 messages answered 429 rate_limit_error',
    429,
  ]);
});

it.each([
  ['a timeout after two retries', [timeout(), timeout(), timeout()], undefined],
  ['a 404 for a retired model', [failed(404, 'not_found_error')], 404],
  ['an answer of an unknown shape', [new Response('{"content":"text"}', { status: 200 })], undefined],
])('throws an API error with the status on %s', async (_name, responses, status) => {
  const { generate } = claude(...responses);
  const error = await generate(request).catch((thrown: unknown) => thrown);
  expect([error instanceof SummaryApiError, error instanceof SummaryApiError && error.status]).toEqual([true, status]);
});

it.each([
  ['a finished answer', finished('end_turn'), { text: 'Runs ESLint on each edited file.' }],
  ['an answer at the output cap', finished('max_tokens', 'Runs ESLint on'), { dropped: 'cut at the output cap' }],
  [
    'a refusal',
    finished('refusal', '', { type: 'refusal', category: 'cyber' }),
    { dropped: 'the answer was blocked: refusal cyber' },
  ],
  ['an empty answer', answer({ content: [], stop_reason: 'end_turn' }), { dropped: 'an empty answer' }],
  ['another stop reason', finished('pause_turn'), { dropped: 'stopped at pause_turn' }],
])('maps %s', async (_name, response, expected) => {
  const { generate } = claude(response);
  expect(await generate(request)).toEqual(expected);
});
