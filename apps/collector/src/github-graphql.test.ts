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

it('stops at a rate limit, and at an error answer that every item of a batch gives alone too', async () => {
  await expect(queryEachApart(answering('RATE_LIMITED'), ['a', 'b'], spec)).rejects.toThrow(
    'GraphQL answered RATE_LIMITED at the query',
  );
  await expect(queryEachApart(answering('INVALID_QUERY'), ['a', 'b'], spec)).rejects.toThrow(
    'GraphQL answered INVALID_QUERY at the query',
  );
});

it('reads a refused batch again one item at a time and gives the error of the item that fails alone', async () => {
  // The batch and item b alone answer with an error; item a alone reads.
  const client: HttpClient = {
    getText: () => Promise.reject(new Error('not used')),
    postText: async (_url, body) =>
      JSON.stringify(
        JSON.parse(body).variables.path0 === 'a' && !body.includes('path1')
          ? { data: { a0: { id: 'x' } } }
          : { data: null, errors: [{ type: 'RESOURCE_LIMITS_EXCEEDED' }] },
      ),
    requests: 0,
  };
  const read = await queryEachApart(client, ['a', 'b'], spec);
  expect(read.map((answer) => ('field' in answer ? answer.field : String(answer.error)))).toEqual([
    { id: 'x' },
    'AnswerError: GraphQL answered RESOURCE_LIMITS_EXCEEDED at the query',
  ]);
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
