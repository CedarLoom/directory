import { z } from 'zod';
import type { Clock } from './clock.ts';
import { AnswerStatusError, createHttpClient, RequestError } from './http-client.ts';
import { type SummaryAnswer, SummaryApiError, type SummaryModel } from './item-summaries.ts';

// https://ai.google.dev/api/generate-content
const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models';
// The free tier's limits are per project and shown only in Google AI Studio; 10 requests a minute stays under them.
const summaryIntervalMs = 6000;
// A summary answer is short; a request that hangs longer than this fails.
const requestTimeoutMs = 60_000;
// The answer holds at most 200 output tokens next to its safety ratings and token counts.
const maxAnswerBytes = 65_536;

const generateContentResponse = z.looseObject({
  candidates: z
    .array(
      z.looseObject({
        content: z
          .looseObject({
            parts: z.array(z.looseObject({ text: z.string().optional(), thought: z.boolean().optional() })).optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  promptFeedback: z.looseObject({ blockReason: z.string().optional() }).optional(),
});

// https://ai.google.dev/api/generate-content#FinishReason: a stop for the content's sake rather than the output cap.
const blockedReasons = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'LANGUAGE']);

type Candidate = NonNullable<z.infer<typeof generateContentResponse>['candidates']>[number];

/** The summary text of an answer candidate, or why it has none. */
function candidateAnswer(candidate: Candidate): SummaryAnswer {
  const reason = candidate.finishReason ?? 'no finish reason';
  if (reason === 'MAX_TOKENS') return { dropped: 'cut at the output cap' };
  if (blockedReasons.has(reason)) return { dropped: `the answer was blocked: ${reason}` };
  if (reason !== 'STOP') return { dropped: `stopped at ${reason}` };
  const parts = candidate.content?.parts ?? [];
  const text = parts.flatMap((part) => (part.thought === true || part.text === undefined ? [] : [part.text])).join('');
  return text.trim() === '' ? { dropped: 'an empty answer' } : { text };
}

/** The summary text of a `generateContent` answer, or why it has none. */
function summaryAnswer(body: string): SummaryAnswer {
  const { candidates, promptFeedback } = generateContentResponse.parse(JSON.parse(body));
  const blockReason = promptFeedback?.blockReason;
  if (blockReason !== undefined) return { dropped: `the request was blocked: ${blockReason}` };
  const candidate = candidates?.[0];
  return candidate === undefined ? { dropped: 'no candidate' } : candidateAnswer(candidate);
}

export interface GeminiOptions {
  apiKey: string;
  fetch: typeof fetch;
  clock: Clock;
  log: (line: string) => void;
}

/** The summary model as `generateContent` requests to the Gemini API, at most one every `summaryIntervalMs`. */
export function geminiSummaryModel({ apiKey, fetch: send, clock, log }: GeminiOptions): SummaryModel {
  const client = createHttpClient({
    fetch: (url, init) => send(url, { ...init, signal: AbortSignal.timeout(requestTimeoutMs) }),
    clock,
    // In a header rather than the `key` query parameter, so the key stays out of every URL.
    headers: { 'x-goog-api-key': apiKey },
    cap: Number.POSITIVE_INFINITY,
    intervalMs: summaryIntervalMs,
    // Two quick retries for a server error; a rate limit, whose wait passes the delay cap, stops at once.
    maxRetries: 2,
    maxDelayMs: 4000,
    log,
  });
  return async ({ model, system, prompt, maxTokens }) => {
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens },
    });
    const label = `Gemini API ${model}:generateContent`;
    try {
      const answer = await client.postText(`${endpoint}/${model}:generateContent`, body, {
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
