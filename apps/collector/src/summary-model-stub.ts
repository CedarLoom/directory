import { SummaryApiError, type SummaryModel, type SummaryRequest } from './item-summaries.ts';
import type { SummaryProviderOptions } from './summary-api.ts';

interface SentRequest {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  at: number;
}

/** A fetch that answers or throws with `responses` in turn over a clock whose sleeps end at once. */
export function recordedFetch(responses: readonly (Response | Error)[]) {
  const queue = [...responses];
  const clock = { time: 0, now: () => clock.time, sleep: async (ms: number) => void (clock.time += ms) };
  const sent: SentRequest[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: input instanceof Request ? input.url : input.toString(),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(typeof init?.body === 'string' ? init.body : 'null'),
      at: clock.time,
    });
    const response = queue.shift();
    if (response === undefined) throw new Error('No response left.');
    if (response instanceof Error) throw response;
    return response;
  };
  return { fetch, clock, sent };
}

/** A summary model over a fetch that answers or throws with `responses` in turn and a clock whose sleeps end at once. */
export function summaryModelStub(
  create: (options: SummaryProviderOptions) => SummaryModel,
  apiKey: string,
  responses: readonly (Response | Error)[],
) {
  const { fetch, clock, sent } = recordedFetch(responses);
  const lines: string[] = [];
  const generate = create({ apiKey, fetch, clock, log: (line) => lines.push(line) });
  return { generate, sent, lines };
}

export function jsonAnswer(body: object): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

export async function apiErrorStatus(
  generate: SummaryModel,
  request: SummaryRequest,
): Promise<[boolean, number | undefined | false]> {
  const error = await generate(request).catch((thrown: unknown) => thrown);
  return [error instanceof SummaryApiError, error instanceof SummaryApiError && error.status];
}
