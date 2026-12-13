import { retryDelay } from './backoff.ts';
import type { Clock } from './clock.ts';
import { createRateLimiter } from './rate-limiter.ts';

/** A request the client did not complete; the run stops and the previously published data stays. */
export class RequestError extends Error {
  override name = 'RequestError';
}

/** The request over the cap, refused before it is sent. */
export class RequestCapError extends RequestError {
  override name = 'RequestCapError';
}

/** A request the server answered with an error status, after any retries. */
export class AnswerStatusError extends RequestError {
  override name = 'AnswerStatusError';
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** An answer body over its size cap. */
export class BodyCapError extends RequestError {
  override name = 'BodyCapError';
}

export interface HttpClientOptions {
  fetch: typeof fetch;
  clock: Clock;
  /** Sent with every request, such as the user agent and the authorization. */
  headers: Readonly<Record<string, string>>;
  /** Most requests sent in one run, retries included. */
  cap: number;
  /** Least time between the starts of two requests. */
  intervalMs: number;
  maxRetries: number;
  /** A longer wait, such as a rate limit reset an hour away, stops the run instead of holding it. */
  maxDelayMs: number;
  /** The waits before retries add up over the run; a wait that would pass this total stops the run instead. */
  maxTotalDelayMs: number;
  /** A request still unanswered or with its body still unread after this long is retried as a network error is. */
  timeoutMs: number;
  log: (line: string) => void;
  /** Reads the body of an error answer for its reason and the wait it asks for; without it the body is not read. */
  errorAnswer?: (body: string) => ErrorAnswer;
}

/** What the body of an error answer says, such as an API's error status and retry delay. */
export interface ErrorAnswer {
  reason?: string;
  delayMs?: number;
}

interface TextRequest {
  accept: string;
  maxBytes: number;
  /** True for a failure the caller handles, such as by reading the request again in parts, so later requests still go out. */
  handled?: (failure: RequestError) => boolean;
  /** Names the request in the log and in errors instead of its URL, such as for a URL that carries third-party text. */
  label?: string;
  /** True for an answer that is always JSON: a body that is not, such as an empty one, is retried like a server error. */
  json?: boolean;
  /** Stops the request, its retry waits and its later attempts, besides the timeout of each attempt. */
  signal?: AbortSignal;
}

export interface HttpClient {
  /** GETs `url` and returns the body as UTF-8 text; a body over `maxBytes` is refused. */
  getText(url: string, request: TextRequest): Promise<string>;
  /** POSTs a JSON `body` to `url` and returns the answer as getText does. */
  postText(url: string, body: string, request: TextRequest): Promise<string>;
  /** Requests sent so far, retries included. */
  readonly requests: number;
}

/** Reads the body as strict UTF-8 and stops reading once it passes `maxBytes`. */
async function readText(response: Response, label: string, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > maxBytes) {
    await response.body?.cancel();
    throw new BodyCapError(`${label}: the body has ${declared} bytes, more than the cap of ${maxBytes}`);
  }
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  // Leaving the loop by a throw cancels the stream.
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new BodyCapError(`${label}: the body has more than the cap of ${maxBytes} bytes`);
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

interface Call {
  method: 'GET' | 'POST';
  url: string;
  label: string;
  body?: string;
  /** Stops the request, its retry waits and its later attempts. */
  signal?: AbortSignal | undefined;
}

function textCall(method: Call['method'], url: string, textRequest: TextRequest, body?: string): Call {
  return {
    method,
    url,
    label: textRequest.label ?? url,
    signal: textRequest.signal,
    ...(body === undefined ? {} : { body }),
  };
}

/** The request as the log and the errors name it. */
function callLine(call: Call): string {
  return `${call.method} ${call.label}`;
}

/** The error's name and the code of its cause, such as a socket error behind `fetch failed`; a message may quote a header. */
function failureReason(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  const { cause } = error;
  const code = cause instanceof Error && 'code' in cause ? ` (${String(cause.code)})` : '';
  return `${error.name}${code}`;
}

/** An error answer: its status with the reason its body names, and the wait before its retry, absent when it stops. */
interface FailedAnswer {
  code: number;
  status: string;
  delay: number | undefined;
}

async function errorAnswer(
  response: Response,
  retry: number,
  options: HttpClientOptions,
  body: () => Promise<string>,
): Promise<FailedAnswer> {
  let answer: ErrorAnswer = {};
  if (options.errorAnswer === undefined) await response.body?.cancel();
  // A body that cannot be read leaves the status alone to name the failure and decide the retry.
  else answer = options.errorAnswer(await body().catch(() => ''));
  const code = response.status;
  const status = answer.reason === undefined ? `${code}` : `${code} ${answer.reason}`;
  const fallback = retry < options.maxRetries ? retryDelay(response, retry, options.clock.now()) : undefined;
  return { code, status, delay: fallback === undefined ? undefined : (answer.delayMs ?? fallback) };
}

const parses = (text: string) => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

/** A JSON answer whose body is not JSON, such as an empty one a gateway cut short, waits as a bad gateway would. */
function notJsonAnswer(response: Response, call: Call, retry: number, options: HttpClientOptions): FailedAnswer {
  const badGateway = { status: 502, headers: response.headers };
  const delay = retry < options.maxRetries ? retryDelay(badGateway, retry, options.clock.now()) : undefined;
  const status = `${response.status} with a body that is not JSON`;
  options.log(`${callLine(call)} ${status}`);
  return { code: response.status, status, delay };
}

/** A failure thrown before the answer or while its body is read, and the wait before its retry, absent when it stops. */
interface ThrownFailure {
  error: unknown;
  delay: number | undefined;
}

/**
 * A RequestError, such as a body over its cap, and an abort by the caller are final; any other, such as a timeout of the
 * attempt, waits as a bad gateway would.
 */
function thrownFailure(error: unknown, call: Call, retry: number, options: HttpClientOptions): ThrownFailure {
  if (error instanceof RequestError || call.signal?.aborted === true) throw error;
  options.log(`${callLine(call)} failed: ${failureReason(error)}`);
  const badGateway = { status: 502, headers: new Headers() };
  return { error, delay: retry < options.maxRetries ? retryDelay(badGateway, retry, options.clock.now()) : undefined };
}

/** Waits before a retry while holding every queued request; false when no retry is left or the wait passes a bound. */
function retryWaits(options: HttpClientOptions, limiter: ReturnType<typeof createRateLimiter>) {
  let waitedMs = 0;
  let heldUntil = Number.NEGATIVE_INFINITY;
  return async (call: Call, delay: number | undefined): Promise<boolean> => {
    if (delay === undefined || delay > options.maxDelayMs) return false;
    const now = options.clock.now();
    // Concurrent requests wait out one hold together, so only the part past the current hold adds to the run's wait.
    const added = Math.max(0, now + delay - Math.max(heldUntil, now));
    if (waitedMs + added > options.maxTotalDelayMs) {
      options.log(`${callLine(call)}: the waits of the run would pass ${options.maxTotalDelayMs} ms`);
      return false;
    }
    waitedMs += added;
    heldUntil = Math.max(heldUntil, now + delay);
    limiter.hold(delay);
    await options.clock.sleep(delay, call.signal);
    return true;
  };
}

/** The headers, body and timeout of the call; a redirect is answered, not followed, so each request passes the cap. */
function requestInit(call: Call, accept: string, { headers, timeoutMs }: HttpClientOptions): RequestInit {
  const json = call.body === undefined ? {} : { 'content-type': 'application/json' };
  const body = call.body === undefined ? {} : { body: call.body };
  const timeout = AbortSignal.timeout(timeoutMs);
  return {
    method: call.method,
    headers: { ...headers, accept, ...json },
    ...body,
    redirect: 'manual',
    signal: call.signal === undefined ? timeout : AbortSignal.any([timeout, call.signal]),
  };
}

/** The failure as a RequestError: a network error, a cut connection or invalid UTF-8 stops the run after its retries. */
function requestError(error: unknown, call: Call): RequestError {
  if (error instanceof RequestError) return error;
  return new RequestError(`${callLine(call)} failed: ${failureReason(error)}`, { cause: error });
}

/** A request refused after the run stopped: a plain RequestError, so no caller handles it as its own request's failure. */
const refused = (stop: RequestError) => new RequestError(stop.message, { cause: stop });

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const { clock, cap, log } = options;
  const limiter = createRateLimiter(clock, options.intervalMs);
  const waitedForRetry = retryWaits(options, limiter);
  let requests = 0;
  // The first failure stops the run, so requests still queued are not sent.
  let stopped: RequestError | undefined;

  async function send(call: Call, accept: string): Promise<Response> {
    if (stopped !== undefined) throw refused(stopped);
    await limiter.waitTurn();
    if (stopped !== undefined) throw refused(stopped);
    if (requests >= cap) throw new RequestCapError(`request cap of ${cap} reached; refused ${callLine(call)}`);
    requests += 1;
    return options.fetch(call.url, requestInit(call, accept, options));
  }

  /** The body of the answer, or the error answer. */
  async function exchange(call: Call, textRequest: TextRequest, retry: number): Promise<string | FailedAnswer> {
    const response = await send(call, textRequest.accept);
    const body = () => readText(response, call.label, textRequest.maxBytes);
    const failed = response.ok ? undefined : await errorAnswer(response, retry, options, body);
    log(`${callLine(call)} ${failed?.status ?? response.status}`);
    if (failed !== undefined) return failed;
    const text = await body();
    return textRequest.json !== true || parses(text) ? text : notJsonAnswer(response, call, retry, options);
  }

  async function attempt(call: Call, textRequest: TextRequest, retry: number): Promise<string> {
    const outcome = await exchange(call, textRequest, retry).catch((error: unknown) =>
      thrownFailure(error, call, retry, options),
    );
    if (typeof outcome === 'string') return outcome;
    if (await waitedForRetry(call, outcome.delay)) return attempt(call, textRequest, retry + 1);
    throw 'error' in outcome
      ? outcome.error
      : new AnswerStatusError(`${callLine(call)} answered ${outcome.status}`, outcome.code);
  }

  async function request(call: Call, textRequest: TextRequest): Promise<string> {
    try {
      return await attempt(call, textRequest, 0);
    } catch (error) {
      const failure = requestError(error, call);
      if (textRequest.handled?.(failure) !== true) stopped ??= failure;
      throw failure;
    }
  }

  return {
    getText: (url, textRequest) => request(textCall('GET', url, textRequest), textRequest),
    postText: (url, body, textRequest) => request(textCall('POST', url, textRequest, body), textRequest),
    get requests() {
      return requests;
    },
  };
}
