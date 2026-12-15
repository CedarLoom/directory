import { expect, it } from 'vitest';
import { summaryModelFor, UnknownSummaryModelError } from './summary-model.ts';
import { jsonAnswer, recordedFetch } from './summary-model-stub.ts';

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

it.each([{}, { ANTHROPIC_API_KEY: '' }])('turns summaries off and logs why when the key is missing', (env) => {
  const lines: string[] = [];
  const { fetch, clock } = recordedFetch([]);
  const generate = summaryModelFor({ model: 'claude-haiku-5-5', env, fetch, clock, log: (line) => lines.push(line) });
  expect({ generate, lines }).toEqual({
    generate: undefined,
    lines: ['summaries: off: ANTHROPIC_API_KEY is unset for claude-haiku-5-5'],
  });
});

it.each(['gpt-5', 'gemini-3.1-flash-lite', 'claude-'])('refuses %s as an unknown summary model', (model) => {
  const { fetch, clock } = recordedFetch([]);
  expect(() =>
    summaryModelFor({
      model,
      env: { ANTHROPIC_API_KEY: 'key' },
      fetch,
      clock,
      log: () => undefined,
    }),
  ).toThrow(UnknownSummaryModelError);
});
