import { z } from 'zod';
import type { ErrorAnswer } from './http-client.ts';
import type { SummaryAnswer, SummaryModel } from './item-summaries.ts';
import { jsonText } from './json-text.ts';
import { type SummaryProviderOptions, summaryApiModel } from './summary-api.ts';

// https://ai.google.dev/api/generate-content
const modelsUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
// The free tier's limits are per project and shown only in Google AI Studio; 10 requests a minute stays under them.
const summaryIntervalMs = 6000;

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

// The error details of https://github.com/googleapis/googleapis/blob/master/google/rpc/error_details.proto: the reason of
// ErrorInfo, the quota ids of QuotaFailure and the delay of RetryInfo, a Duration as JSON maps it, such as "37s".
const errorResponse = jsonText.pipe(
  z.looseObject({
    error: z.looseObject({
      status: z.string().optional(),
      details: z
        .array(
          z.looseObject({
            reason: z.string().optional(),
            violations: z.array(z.looseObject({ quotaId: z.string().optional() })).optional(),
            retryDelay: z.string().optional(),
          }),
        )
        .optional(),
    }),
  }),
);

/** The error status, reasons and quota ids of an error answer, and the wait its RetryInfo asks for; never its message. */
function errorAnswer(body: string): ErrorAnswer {
  const parsed = errorResponse.safeParse(body);
  if (!parsed.success) return {};
  const { status, details = [] } = parsed.data.error;
  const names = details.flatMap(({ reason, violations = [] }) => [reason, ...violations.map(({ quotaId }) => quotaId)]);
  const reasons = [status, ...names].filter((name) => name !== undefined);
  const seconds = /^(\d+(?:\.\d+)?)s$/.exec(
    details.find(({ retryDelay }) => retryDelay !== undefined)?.retryDelay ?? '',
  );
  return {
    ...(reasons.length === 0 ? {} : { reason: reasons.join(' ') }),
    ...(seconds === null ? {} : { delayMs: Math.ceil(Number(seconds[1]) * 1000) }),
  };
}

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

/** The summary model as `generateContent` requests to the Gemini API, at most one every `summaryIntervalMs`. */
export function geminiSummaryModel(options: SummaryProviderOptions): SummaryModel {
  return summaryApiModel(options, {
    // In a header rather than the `key` query parameter, so the key stays out of every URL.
    headers: { 'x-goog-api-key': options.apiKey },
    intervalMs: summaryIntervalMs,
    errorAnswer,
    endpoint: ({ model, system, prompt, maxTokens }) => ({
      url: `${modelsUrl}/${model}:generateContent`,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: maxTokens },
      }),
      label: `Gemini API ${model}:generateContent`,
    }),
    parseAnswer: summaryAnswer,
  });
}
