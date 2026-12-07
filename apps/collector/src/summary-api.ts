import type { Clock } from './clock.ts';
import { AnswerStatusError, createHttpClient, type ErrorAnswer, RequestError } from './http-client.ts';
import { type SummaryAnswer, SummaryApiError, type SummaryModel, type SummaryRequest } from './item-summaries.ts';

// A summary answer is short; a request that hangs longer than this is retried as a server error is.
const requestTimeoutMs = 60_000;
// The answer holds at most 200 output tokens next to its metadata.
const maxAnswerBytes = 65_536;

export interface SummaryProviderOptions {
  apiKey: string;
  fetch: typeof fetch;
  clock: Clock;
  log: (line: string) => void;
}

interface SummaryApiConfig {
  headers: Readonly<Record<string, string>>;
  intervalMs: number;
  errorAnswer: (body: string) => ErrorAnswer;
  endpoint: (request: SummaryRequest) => { url: string; body: string; label: string };
  parseAnswer: (body: string) => SummaryAnswer;
}

/** A summary model over a JSON POST API, with two retries up to a minute and any failure wrapped as SummaryApiError. */
export function summaryApiModel(
  { fetch, clock, log }: SummaryProviderOptions,
  { headers, intervalMs, errorAnswer, endpoint, parseAnswer }: SummaryApiConfig,
): SummaryModel {
  const client = createHttpClient({
    fetch,
    clock,
    headers,
    cap: Number.POSITIVE_INFINITY,
    intervalMs,
    // Two retries of a timeout, a network error, a rate limit or a server error, after the wait the answer asks for, up
    // to a minute.
    maxRetries: 2,
    maxDelayMs: 60_000,
    // The step's time budget bounds its waits.
    maxTotalDelayMs: Number.POSITIVE_INFINITY,
    timeoutMs: requestTimeoutMs,
    log,
    errorAnswer,
  });
  return async (request) => {
    const { url, body, label } = endpoint(request);
    try {
      const answer = await client.postText(url, body, {
        accept: 'application/json',
        maxBytes: maxAnswerBytes,
        label,
      });
      return parseAnswer(answer);
    } catch (error) {
      // Every failure ends the summary step, not the run; an unreadable answer is not quoted, as it may echo the source.
      const message = error instanceof RequestError ? error.message : `${label} gave an answer of an unknown shape`;
      throw new SummaryApiError(message, error instanceof AnswerStatusError ? error.status : undefined, {
        cause: error,
      });
    }
  };
}
