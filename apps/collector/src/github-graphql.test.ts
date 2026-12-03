import { expect, it } from 'vitest';
import { queryEachApart } from './github-graphql.ts';
import { createHttpClient, type HttpClient } from './http-client.ts';

/** A client whose every GraphQL answer holds one error of `type` and no data. */
function answering(type: string): HttpClient {
  return {
    getText: () => Promise.reject(new Error('not used')),
    postText: async () => JSON.stringify({ data: null, errors: [{ type }] }),
    requests: 0,
  };
}

const spec = {
  name: 'Folders',
  variables: { path: 'String!' },
  field: (variable: (name: string) => string) => `object(expression: ${variable('path')}) { id }`,
  values: (path: string) => ({ path }),
  fragments: '',
  batchSize: 2,
};

it('stops at a rate limit instead of reading each item alone', async () => {
  const [limited, refused] = await Promise.allSettled([
    queryEachApart(answering('RATE_LIMITED'), ['a', 'b'], spec),
    queryEachApart(answering('RESOURCE_LIMITS_EXCEEDED'), ['a', 'b'], spec),
  ]);
  expect({
    limited: limited.status === 'rejected' ? String(limited.reason) : 'read',
    refused:
      refused.status === 'fulfilled' ? refused.value.map((answer) => String(Object.values(answer)[0])) : 'stopped',
  }).toEqual({
    limited: 'RequestError: GraphQL answered RATE_LIMITED at the query',
    refused: [
      'AnswerError: GraphQL answered RESOURCE_LIMITS_EXCEEDED at the query',
      'AnswerError: GraphQL answered RESOURCE_LIMITS_EXCEEDED at the query',
    ],
  });
});

/** A client over a fetch that answers with `responses` in turn and a clock whose sleeps end at once. */
function answeringIn(responses: Response[]): HttpClient {
  const clock = { time: 0, now: () => clock.time, sleep: async (ms: number) => void (clock.time += ms) };
  const fetch = async () => responses.shift() ?? Promise.reject(new Error('no response left'));
  const options = { fetch, clock, headers: {}, cap: 10, intervalMs: 0, maxDelayMs: 60_000, log: () => undefined };
  return createHttpClient({ ...options, maxRetries: 2, maxTotalDelayMs: 600_000, timeoutMs: 1000 });
}

const empty = (status: number) => new Response('', { status });

it('reads a batch again after an empty answer and stops with its status and query once the retries run out', async () => {
  const read = await queryEachApart(
    answeringIn([empty(502), empty(200), new Response(JSON.stringify({ data: { a0: { id: 'x' } } }))]),
    ['a'],
    spec,
  );
  const stopped = queryEachApart(answeringIn([empty(200), empty(200), empty(200)]), ['a'], spec);
  expect(read).toEqual([{ field: { id: 'x' } }]);
  await expect(stopped).rejects.toThrow(
    'POST https://api.github.com/graphql (query Folders) answered 200 with a body that is not JSON',
  );
});
