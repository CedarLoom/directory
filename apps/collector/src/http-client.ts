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
  /** False for a caller that handles a body over `maxBytes`, so later requests still go out. */
  oversizeStops?: boolean;
  /** Names the request in the log and in errors instead of its URL, for a URL that carries third-party text. */
  label?: string;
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
}

function textCall(method: Call['method'], url: string, textRequest: TextRequest, body?: string): Call {
  return { method, url, label: textRequest.label ?? url, ...(body === undefined ? {} : { body }) };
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

/** The answer, or undefined after a timeout the caller's fetch sets while a retry is left, which is retried. */
async function unlessTimedOut(answer: Promise<Response>, call: Call, retryLeft: boolean, log: (line: string) => void) {
  try {
    return await answer;
  } catch (error) {
    if (!(retryLeft && error instanceof Error && error.name === 'TimeoutError')) throw error;
    log(`${callLine(call)} failed: ${failureReason(error)}`);
    return undefined;
  }
}

/** The status of an error answer with the reason its body names, and the wait before its retry, absent when it stops. */
async function errorAnswer(response: Response, retry: number, options: HttpClientOptions, body: () => Promise<string>) {
  let answer: ErrorAnswer = {};
  if (options.errorAnswer === undefined) await response.body?.cancel();
  else answer = options.errorAnswer(await body());
  const status = answer.reason === undefined ? `${response.status}` : `${response.status} ${answer.reason}`;
  const fallback = retry < options.maxRetries ? retryDelay(response, retry, options.clock.now()) : undefined;
  const delay = fallback === undefined ? undefined : (answer.delayMs ?? fallback);
  return { status, delay: delay === undefined || delay > options.maxDelayMs ? undefined : delay };
}

/** The failure as a RequestError: a network error, a cut connection or invalid UTF-8 also stops the run. */
function requestError(error: unknown, call: Call): RequestError {
  if (error instanceof RequestError) return error;
  return new RequestError(`${callLine(call)} failed: ${failureReason(error)}`, { cause: error });
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const { clock, cap, log } = options;
  const limiter = createRateLimiter(clock, options.intervalMs);
  let requests = 0;
  // The first failure stops the run, so requests still queued are not sent.
  let stopped: RequestError | undefined;

  async function send(call: Call, accept: string): Promise<Response> {
    if (stopped !== undefined) throw stopped;
    await limiter.waitTurn();
    if (stopped !== undefined) throw stopped;
    if (requests >= cap) throw new RequestCapError(`request cap of ${cap} reached; refused ${callLine(call)}`);
    requests += 1;
    const headers = {
      ...options.headers,
      accept,
      ...(call.body === undefined ? {} : { 'content-type': 'application/json' }),
    };
    // A redirect is answered, not followed, so every request sent passes the cap and the limiter.
    const body = call.body === undefined ? {} : { body: call.body };
    return options.fetch(call.url, { method: call.method, headers, ...body, redirect: 'manual' });
  }

  async function attempt(call: Call, textRequest: TextRequest, retry: number): Promise<string> {
    const response = await unlessTimedOut(send(call, textRequest.accept), call, retry < options.maxRetries, log);
    // A timeout is retried like a server error, at the limiter's next turn.
    if (response === undefined) return attempt(call, textRequest, retry + 1);
    const body = () => readText(response, call.label, textRequest.maxBytes);
    const failed = response.ok ? undefined : await errorAnswer(response, retry, options, body);
    log(`${callLine(call)} ${failed?.status ?? response.status}`);
    if (failed === undefined) return body();
    if (failed.delay === undefined)
      throw new AnswerStatusError(`${callLine(call)} answered ${failed.status}`, response.status);
    limiter.hold(failed.delay);
    await clock.sleep(failed.delay);
    return attempt(call, textRequest, retry + 1);
  }

  async function request(call: Call, textRequest: TextRequest): Promise<string> {
    try {
      return await attempt(call, textRequest, 0);
    } catch (error) {
      const failure = requestError(error, call);
      if (!(failure instanceof BodyCapError && textRequest.oversizeStops === false)) stopped ??= failure;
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
