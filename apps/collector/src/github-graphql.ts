import { z } from 'zod';
import { AnswerStatusError, BodyCapError, type ErrorAnswer, type HttpClient, RequestError } from './http-client.ts';
import { jsonText } from './json-text.ts';

/** An answer whose errors refuse the query; the request itself went through. */
class AnswerError extends RequestError {
  override name = 'AnswerError';
}

const endpoint = 'https://api.github.com/graphql';
// A batch of marketplace files can pass a few MB; the cap only stops a runaway answer.
const maxBytes = 32 * 1024 * 1024;

const answer = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  errors: z
    .array(z.object({ type: z.string().optional(), path: z.array(z.union([z.string(), z.int()])).optional() }))
    .optional(),
});

/** The error types of an error answer, such as a 502 of a query that ran out of time; never its messages. */
export function graphQlErrorAnswer(body: string): ErrorAnswer {
  const errors = jsonText.pipe(answer).safeParse(body).data?.errors ?? [];
  const types = new Set(errors.map(({ type }) => type ?? 'untyped error'));
  return types.size === 0 ? {} : { reason: [...types].join(', ') };
}

/** A server error after the retries, such as GitHub's answer to a query past its 10 seconds, may pass in a smaller batch. */
const serverError = (failure: unknown): failure is AnswerStatusError =>
  failure instanceof AnswerStatusError && failure.status >= 500;

/**
 * Whether the caller reads a batch of `size` items again after `failure`: in halves after a server error, and when
 * `apart`, after an error answer or a body over the cap, which an item read alone gives as its own error.
 */
function handled(failure: unknown, size: number, apart: boolean): failure is RequestError {
  return (
    (size > 1 && serverError(failure)) || (apart && (failure instanceof AnswerError || failure instanceof BodyCapError))
  );
}

/** Sends one query; a missing or blocked repository reads as null, any other error stops the run unless it is handled. */
async function query(
  client: HttpClient,
  name: string,
  request: { query: string; variables: Record<string, unknown> },
  handles: (failure: RequestError) => boolean,
) {
  const body = await client.postText(endpoint, JSON.stringify(request), {
    accept: 'application/json',
    maxBytes,
    handled: handles,
    label: `${endpoint} (query ${name})`,
    json: true,
  });
  const { data, errors = [] } = answer.parse(JSON.parse(body));
  const fatal = errors.filter(({ type }) => type !== 'NOT_FOUND' && type !== 'FORBIDDEN');
  // A rate limit holds for the token, not for one item, so no item read alone would pass it.
  const Failure = fatal.some(({ type }) => type === 'RATE_LIMITED') ? RequestError : AnswerError;
  // Types and paths only: an error message can quote third-party text.
  if (fatal.length > 0 || data == null)
    throw new Failure(
      `GraphQL answered ${fatal.map(({ type, path = [] }) => `${type ?? 'error'} at ${path.join('.') || 'the query'}`).join(', ') || 'no data'}`,
    );
  return data;
}

/** One aliased field per item; every third-party value travels as a variable, never in the query text. */
export interface AliasedQuery<T> {
  name: string;
  /** Variable names and GraphQL types each item binds, such as `{ owner: 'String!' }`. */
  variables: Readonly<Record<string, string>>;
  /** The field of one item; `variable(name)` gives the item's own variable. */
  field(variable: (name: string) => string): string;
  values(item: T): Readonly<Record<string, string | null>>;
  fragments: string;
  /** Variables all items share, declared and bound once. */
  shared?: { types: Readonly<Record<string, string>>; values: Readonly<Record<string, unknown>> };
  batchSize: number;
}

/** The variable `name` of the item at `index`. */
const own = (index: number) => (name: string) => `$${name}${index}`;

async function queryBatch<T>(
  client: HttpClient,
  batch: readonly T[],
  spec: AliasedQuery<T>,
  apart: boolean,
): Promise<unknown[]> {
  const declarations = [
    ...Object.entries(spec.shared?.types ?? {}).map(([name, type]) => `$${name}: ${type}`),
    ...batch.flatMap((_, index) =>
      Object.entries(spec.variables).map(([name, type]) => `${own(index)(name)}: ${type}`),
    ),
  ];
  const fields = batch.map((_, index) => `a${index}: ${spec.field(own(index))}`);
  const variables = {
    ...spec.shared?.values,
    ...Object.fromEntries(
      batch.flatMap((item, index) =>
        Object.entries(spec.values(item)).map(([name, value]) => [`${name}${index}`, value]),
      ),
    ),
  };
  const data = await query(
    client,
    spec.name,
    { query: `query ${spec.name}(${declarations.join(', ')}) { ${fields.join(' ')} } ${spec.fragments}`, variables },
    (failure) => handled(failure, batch.length, apart),
  );
  return batch.map((_, index) => data[`a${index}`] ?? null);
}

const batchesOf = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

/** An item's field, or the error of the answer to the item read alone. */
export type ItemAnswer = { field: unknown } | { error: RequestError };

/**
 * Reads a batch whose items start at index `first` of the query's items, and a batch that fails as `handled` says again
 * in halves down to single items; a server error of an item read alone stops the run naming the item.
 */
async function readInHalves<T>(
  { client, spec, apart }: { client: HttpClient; spec: AliasedQuery<T>; apart: boolean },
  batch: readonly T[],
  first: number,
): Promise<ItemAnswer[]> {
  try {
    return (await queryBatch(client, batch, spec, apart)).map((field) => ({ field }));
  } catch (error) {
    if (!handled(error, batch.length, apart))
      throw serverError(error)
        ? new RequestError(`${error.message} for item ${first + 1} read alone`, { cause: error })
        : error;
    if (batch.length === 1) return [{ error }];
    const middle = Math.ceil(batch.length / 2);
    const halves = await Promise.all([
      readInHalves({ client, spec, apart }, batch.slice(0, middle), first),
      readInHalves({ client, spec, apart }, batch.slice(middle), first + middle),
    ]);
    return halves.flat();
  }
}

/** Runs the query over `items` in batches and returns each item's field, null for a missing or blocked repository. */
export async function queryEach<T>(client: HttpClient, items: readonly T[], spec: AliasedQuery<T>): Promise<unknown[]> {
  const results = await Promise.all(
    batchesOf(items, spec.batchSize).map((batch, index) =>
      readInHalves({ client, spec, apart: false }, batch, index * spec.batchSize),
    ),
  );
  // Read without `apart`, an item gives its field or stops the run.
  return results.flat().map((read) => {
    if ('error' in read) throw read.error;
    return read.field;
  });
}

/**
 * Runs the query as queryEach does, but also reads a batch that GraphQL refuses or that answers over the cap again in
 * halves, so one item's answer cannot fail the others; an item that fails alone gives its error, unless every item of
 * the batch fails alone with an error answer.
 */
export async function queryEachApart<T>(
  client: HttpClient,
  items: readonly T[],
  spec: AliasedQuery<T>,
): Promise<ItemAnswer[]> {
  const read = async (batch: readonly T[], index: number): Promise<ItemAnswer[]> => {
    const answers = await readInHalves({ client, spec, apart: true }, batch, index * spec.batchSize);
    const refused = answers.flatMap((single) =>
      'error' in single && single.error instanceof AnswerError ? [single.error] : [],
    );
    // An error answer that every item gives alone comes from the query, not from one item, so it stops the run.
    if (batch.length > 1 && refused.length === answers.length) throw refused[0];
    return answers;
  };
  return (await Promise.all(batchesOf(items, spec.batchSize).map(read))).flat();
}
