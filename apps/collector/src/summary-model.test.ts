import { expect, it } from 'vitest';
import { summaryModelFor, UnknownSummaryModelError } from './summary-model.ts';
import { jsonAnswer, recordedFetch } from './summary-model-stub.ts';

it('routes gemini- models to the Gemini API with GEMINI_API_KEY', async () => {
  const { fetch, clock, sent } = recordedFetch([
    jsonAnswer({
      candidates: [{ content: { role: 'model', parts: [{ text: 'Runs ESLint.' }] }, finishReason: 'STOP' }],
    }),
  ]);
  const generate = summaryModelFor({
    model: 'gemini-3.1-flash-lite',
    env: { GEMINI_API_KEY: 'test-gemini-key' },
    fetch,
    clock,
    log: () => undefined,
  });
  const answer = await generate?.({
    model: 'gemini-3.1-flash-lite',
    system: 'Describe.',
    prompt: 'Runs ESLint.',
    maxTokens: 200,
  });
  expect({ url: sent[0]?.url, key: sent[0]?.headers['x-goog-api-key'], answer }).toEqual({
    url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',
    key: 'test-gemini-key',
    answer: { text: 'Runs ESLint.' },
  });
});

it('routes claude- models to the Claude API with ANTHROPIC_API_KEY', async () => {
  const { fetch, clock, sent } = recordedFetch([
    jsonAnswer({
      content: [{ type: 'text', text: 'Runs ESLint.' }],
      stop_reason: 'end_turn',
      stop_details: null,
    }),
  ]);
  const generate = summaryModelFor({
    model: 'claude-haiku-5-5',
    env: { ANTHROPIC_API_KEY: 'test-anthropic-key' },
    fetch,
    clock,
    log: () => undefined,
  });
  const answer = await generate?.({
    model: 'claude-haiku-5-5',
    system: 'Describe.',
    prompt: 'Runs ESLint.',
    maxTokens: 200,
  });
  expect({ url: sent[0]?.url, key: sent[0]?.headers['x-api-key'], answer }).toEqual({
    url: 'https://api.anthropic.com/v1/messages',
    key: 'test-anthropic-key',
    answer: { text: 'Runs ESLint.' },
  });
});

it.each([
  [
    'gemini-3.1-flash-lite',
    { ANTHROPIC_API_KEY: 'other-key', GEMINI_API_KEY: '' },
    'summaries: off: GEMINI_API_KEY is unset for gemini-3.1-flash-lite',
  ],
  [
    'claude-haiku-5-5',
    { GEMINI_API_KEY: 'other-key' },
    'summaries: off: ANTHROPIC_API_KEY is unset for claude-haiku-5-5',
  ],
])('turns summaries off and logs why when the key for %s is missing', (model, env, expectedLine) => {
  const lines: string[] = [];
  const { fetch, clock } = recordedFetch([]);
  const generate = summaryModelFor({ model, env, fetch, clock, log: (line) => lines.push(line) });
  expect({ generate, lines }).toEqual({ generate: undefined, lines: [expectedLine] });
});

it.each(['gpt-5', 'gemini-', 'claude-'])('refuses %s as an unknown summary provider', (model) => {
  const { fetch, clock } = recordedFetch([]);
  expect(() =>
    summaryModelFor({
      model,
      env: { GEMINI_API_KEY: 'key', ANTHROPIC_API_KEY: 'key' },
      fetch,
      clock,
      log: () => undefined,
    }),
  ).toThrow(UnknownSummaryModelError);
});
