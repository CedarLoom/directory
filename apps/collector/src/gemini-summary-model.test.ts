import { expect, it } from 'vitest';
import { geminiSummaryModel } from './gemini-summary-model.ts';
import { SummaryApiError, type SummaryRequest } from './item-summaries.ts';

const apiKey = 'test-gemini-key-0123456789';
const request: SummaryRequest = {
  model: 'gemini-3.1-flash-lite',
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

/** The Gemini model over a fetch that answers or throws with `responses` in turn and a clock whose sleeps end at once. */
function gemini(...responses: (Response | Error)[]) {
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
  const generate = geminiSummaryModel({ apiKey, fetch, clock, log: (line) => lines.push(line) });
  return { generate, sent, lines };
}

function answer(body: object): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

function finished(finishReason: string, text = 'Runs ESLint on each edited file.'): Response {
  return answer({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason }] });
}

it('sends the key in the x-goog-api-key header and never in the URL or the log', async () => {
  const { generate, sent, lines } = gemini(finished('STOP'));
  await generate(request);
  expect({
    url: sent[0]?.url,
    key: sent[0]?.headers['x-goog-api-key'],
    body: sent[0]?.body,
    keyInLog: lines.some((line) => line.includes(apiKey)),
  }).toEqual({
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
    key: 'test-gemini-key-0123456789',
    body: {
      systemInstruction: { parts: [{ text: 'Describe the item.' }] },
      contents: [
        { role: 'user', parts: [{ text: 'The plugin lint and its README:\n<source>\nRuns ESLint.\n</source>' }] },
      ],
      generationConfig: { maxOutputTokens: 200 },
    },
    keyInLog: false,
  });
});

it('starts the requests at least six seconds apart, at most ten a minute', async () => {
  const { generate, sent } = gemini(finished('STOP'), finished('STOP'), finished('STOP'));
  await generate(request);
  await generate(request);
  await generate(request);
  expect(sent.map(({ at }) => at)).toEqual([0, 6000, 12_000]);
});

/** An error answer with the error details of a quota or an overload, as the Gemini API sends them. */
function failed(status: number, details: object[]): Response {
  const error = { code: status, message: 'Quota exceeded for the request body', status: 'RESOURCE_EXHAUSTED', details };
  return new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });
}

const retryInfo = (retryDelay: string) => ({ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay });
const quotaFailure = (quotaId: string) => ({
  '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
  violations: [{ quotaId }],
});
const timeout = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

it.each([429, 503])('retries a %i after the delay its RetryInfo asks for', async (status) => {
  const { generate, sent } = gemini(failed(status, [retryInfo('37s')]), finished('STOP'));
  expect(await generate(request)).toEqual({ text: 'Runs ESLint on each edited file.' });
  expect(sent.map(({ at }) => at)).toEqual([0, 37_000]);
});

/** An answer whose body fails with a timeout once read, as after its headers the connection stalls. */
const stalled = () => new Response(new ReadableStream({ start: (controller) => controller.error(timeout()) }));

it.each([
  ['before the answer', timeout],
  ['while reading its body', stalled],
])('retries a request timed out %s at its next turn, six seconds after the last start', async (_name, failure) => {
  const { generate, sent } = gemini(failure(), finished('STOP'));
  expect(await generate(request)).toEqual({ text: 'Runs ESLint on each edited file.' });
  expect(sent.map(({ at }) => at)).toEqual([0, 6000]);
});

it.each([
  [
    'a daily quota whose wait passes a minute',
    [failed(429, [quotaFailure('GenerateRequestsPerDayPerProjectPerModel-FreeTier'), retryInfo('3600s')])],
    'POST Gemini API gemini-3.1-flash-lite:generateContent answered 429 RESOURCE_EXHAUSTED GenerateRequestsPerDayPerProjectPerModel-FreeTier',
  ],
  [
    'a timeout after two retries',
    [timeout(), timeout(), timeout()],
    'POST Gemini API gemini-3.1-flash-lite:generateContent failed: TimeoutError',
  ],
])('names the status and reason that stop the step on %s, never the message', async (_name, responses, message) => {
  const { generate } = gemini(...responses);
  const error = await generate(request).catch((thrown: unknown) => thrown);
  expect(error instanceof SummaryApiError && error.message).toBe(message);
});

it.each([
  ['a 429 whose wait passes a minute', [failed(429, [retryInfo('3600s')])], 429],
  ['a 404 for a retired model', [new Response('{"error":{"code":404}}', { status: 404 })], 404],
  ['a 503 after two retries', [503, 503, 503].map((status) => new Response('', { status })), 503],
  ['an answer of an unknown shape', [new Response('not JSON', { status: 200 })], undefined],
])('throws an API error with the status on %s', async (_name, responses, status) => {
  const { generate } = gemini(...responses);
  const error = await generate(request).catch((thrown: unknown) => thrown);
  expect([error instanceof SummaryApiError, error instanceof SummaryApiError && error.status]).toEqual([true, status]);
});

it.each([
  ['a finished answer', finished('STOP'), { text: 'Runs ESLint on each edited file.' }],
  ['an answer at the output cap', finished('MAX_TOKENS', 'Runs ESLint on'), { dropped: 'cut at the output cap' }],
  ['a safety stop', finished('SAFETY', ''), { dropped: 'the answer was blocked: SAFETY' }],
  [
    'a blocked prompt',
    answer({ promptFeedback: { blockReason: 'SAFETY' } }),
    { dropped: 'the request was blocked: SAFETY' },
  ],
  ['no candidate', answer({ candidates: [] }), { dropped: 'no candidate' }],
  ['an empty candidate', answer({ candidates: [{ finishReason: 'STOP' }] }), { dropped: 'an empty answer' }],
  ['another finish reason', finished('OTHER'), { dropped: 'stopped at OTHER' }],
])('maps %s', async (_name, response, expected) => {
  const { generate } = gemini(response);
  expect(await generate(request)).toEqual(expected);
});
