import { z } from 'zod';
import type { ErrorAnswer } from './http-client.ts';
import type { SummaryAnswer, SummaryModel } from './item-summaries.ts';
import { jsonText } from './json-text.ts';
import { type SummaryProviderOptions, summaryApiModel } from './summary-api.ts';

// https://platform.claude.com/docs/en/api/messages
const messagesUrl = 'https://api.anthropic.com/v1/messages';
const apiVersion = '2026-10-21';
// 50 requests a minute, the lowest usage tier's limit: https://platform.claude.com/docs/en/api/rate-limits
const summaryIntervalMs = 1200;
// Thinking counts against max_tokens; without it Haiku drafts and corrects its answer in the visible text.
const thinkingTokens = 3500;

const messageResponse = z.looseObject({
  content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })),
  stop_reason: z.string().nullable(),
  stop_details: z.looseObject({ category: z.string().nullable().optional() }).nullable().optional(),
});

// https://platform.claude.com/docs/en/api/errors: the error type, such as rate_limit_error or overloaded_error.
const errorResponse = jsonText.pipe(z.looseObject({ error: z.looseObject({ type: z.string().optional() }) }));

/** The error type of an error answer; never its message. The wait comes from the retry-after header. */
function errorAnswer(body: string): ErrorAnswer {
  const type = errorResponse.safeParse(body).data?.error.type;
  return type === undefined ? {} : { reason: type };
}

/** The summary text of a Messages answer, or why it has none. */
function summaryAnswer(body: string): SummaryAnswer {
  const { content, stop_reason: reason, stop_details: details } = messageResponse.parse(JSON.parse(body));
  if (reason === 'max_tokens') return { dropped: 'cut at the output cap' };
  if (reason === 'refusal')
    return { dropped: `the answer was blocked: refusal ${details?.category ?? 'without category'}` };
  if (reason !== 'end_turn') return { dropped: `stopped at ${reason ?? 'no stop reason'}` };
  const text = content
    .flatMap((block) => (block.type === 'text' && block.text !== undefined ? [block.text] : []))
    .join('');
  return text.trim() === '' ? { dropped: 'an empty answer' } : { text };
}

/** The summary model as Messages API requests, at most one every `summaryIntervalMs`. */
export function claudeSummaryModel(options: SummaryProviderOptions): SummaryModel {
  return summaryApiModel(options, {
    headers: { 'x-api-key': options.apiKey, 'anthropic-version': apiVersion },
    intervalMs: summaryIntervalMs,
    errorAnswer,
    endpoint: ({ model, system, prompt, maxTokens }) => ({
      url: messagesUrl,
      body: JSON.stringify({
        model,
        max_tokens: maxTokens + thinkingTokens,
        system,
        messages: [{ role: 'user', content: prompt }],
        thinking: { type: 'adaptive' },
        output_config: { effort: 'low' },
      }),
      label: `Claude API ${model} messages`,
    }),
    parseAnswer: summaryAnswer,
  });
}
