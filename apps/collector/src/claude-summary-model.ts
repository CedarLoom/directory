import { z } from 'zod';
import type { Clock } from './clock.ts';
import { AnswerStatusError, createHttpClient, type ErrorAnswer, RequestError } from './http-client.ts';
import { type SummaryAnswer, SummaryApiError, type SummaryModel } from './item-summaries.ts';
import { jsonText } from './json-text.ts';

// https://platform.claude.com/docs/en/api/messages
const endpoint = 'https://api.anthropic.com/v1/messages';
const apiVersion = '2026-10-21';
// 50 requests a minute, the lowest usage tier's limit: https://platform.claude.com/docs/en/api/rate-limits
const summaryIntervalMs = 1200;
// A summary answer is short; a request that hangs longer than this is retried as a server error is.
const requestTimeoutMs = 60_000;
// The answer holds at most 200 output tokens next to its usage counts.
const maxAnswerBytes = 65_536;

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

export interface ClaudeOptions {
  apiKey: string;
  fetch: typeof fetch;
  clock: Clock;
  log: (line: string) => void;
}

/** The summary model as Messages API requests, at most one every `summaryIntervalMs`. */
export function claudeSummaryModel({ apiKey, fetch, clock, log }: ClaudeOptions): SummaryModel {
  const client = createHttpClient({
    fetch,
    clock,
    headers: { 'x-api-key': apiKey, 'anthropic-version': apiVersion },
    cap: Number.POSITIVE_INFINITY,
    intervalMs: summaryIntervalMs,
    // Two retries of a timeout, a network error, a rate limit or a server error such as 529 overloaded, after the wait
    // its retry-after header asks for, up to a minute.
    maxRetries: 2,
    maxDelayMs: 60_000,
    // The step's time budget bounds its waits.
    maxTotalDelayMs: Number.POSITIVE_INFINITY,
    timeoutMs: requestTimeoutMs,
    log,
    errorAnswer,
  });
  return async ({ model, system, prompt, maxTokens }) => {
    const body = JSON.stringify({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
      // Two sentences need no reasoning, and thinking tokens would count against the output cap.
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
    const label = `Claude API ${model} messages`;
    try {
      const answer = await client.postText(endpoint, body, {
        accept: 'application/json',
        maxBytes: maxAnswerBytes,
        label,
      });
      return summaryAnswer(answer);
    } catch (error) {
      // Every failure ends the summary step, not the run; an unreadable answer is not quoted, as it may echo the source.
      const message = error instanceof RequestError ? error.message : `${label} gave an answer of an unknown shape`;
      throw new SummaryApiError(message, error instanceof AnswerStatusError ? error.status : undefined, {
        cause: error,
      });
    }
  };
}
