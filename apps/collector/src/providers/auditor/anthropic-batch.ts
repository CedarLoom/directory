import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import type {
  BatchCreateParams,
  MessageBatch,
  MessageBatchResult,
  MessageBatchSucceededResult,
} from '@anthropic-ai/sdk/resources/messages/batches';
import type { Message, Usage } from '@anthropic-ai/sdk/resources/messages/messages';
import { z } from 'zod';
import { missing } from '../../data-folder.ts';
import {
  type AuditAnswer,
  type AuditRequest,
  type AuditResults,
  type Auditor,
  type RequestUsage,
  answerSchema,
  auditInput,
  auditSystemPrompt,
  readAnswer,
} from './contract.ts';

/** The fields of an answered request the auditor reads. */
type Answered = Pick<Message, 'model' | 'stop_reason' | 'content'> & {
  usage: Pick<
    Usage,
    | 'input_tokens'
    | 'cache_creation_input_tokens'
    | 'cache_read_input_tokens'
    | 'output_tokens'
    | 'output_tokens_details'
  >;
};

export type BatchResult =
  | Exclude<MessageBatchResult, MessageBatchSucceededResult>
  | { type: 'succeeded'; message: Answered };

/** The part of the SDK's `client.messages.batches` the auditor uses. */
export interface BatchClient {
  create(params: BatchCreateParams): Promise<Pick<MessageBatch, 'id'>>;
  retrieve(id: string): Promise<Pick<MessageBatch, 'processing_status'>>;
  results(id: string): Promise<AsyncIterable<{ custom_id: string; result: BatchResult }>>;
}

export interface BatchSettings {
  batches: BatchClient;
  /** The file that keeps the id of each batch in flight by the hash of its requests, so a stopped run resumes it. */
  stateFile: string;
  /** Waits between two status reads of a batch. */
  wait: () => Promise<void>;
  log: (line: string) => void;
}

// Room for adaptive thinking at the rubric's effort beside an answer of four short reasons.
const maxTokens = 16_000;

const batchIds = z.record(z.string(), z.string());

async function readState(file: string): Promise<Record<string, string>> {
  try {
    return batchIds.parse(JSON.parse(await readFile(file, 'utf8')));
  } catch (error) {
    if (missing(error)) return {};
    throw error;
  }
}

/** The Messages request of an audit: the CLI path's prompt and answer schema, the system prompt cached for the batch. */
function batchRequest(request: AuditRequest, index: number): BatchCreateParams.Request {
  const { judged } = request;
  return {
    custom_id: `r${index}`,
    params: {
      model: judged.model,
      max_tokens: maxTokens,
      // A batch can run past the 5-minute cache lifetime.
      system: [{ type: 'text', text: auditSystemPrompt(judged), cache_control: { type: 'ephemeral', ttl: '1h' } }],
      messages: [{ role: 'user', content: auditInput(request) }],
      output_config: { effort: judged.effort, format: { type: 'json_schema', schema: answerSchema(judged) } },
    },
  };
}

/** The audit of a result; an answer of another model would not compare. */
function answerOf(result: BatchResult, request: AuditRequest): AuditAnswer | Error {
  if (result.type === 'errored') return new Error(`the batch request failed: ${result.error.error.type}`);
  if (result.type !== 'succeeded') return new Error(`the batch request ${result.type}`);
  const { model, stop_reason: stop, content } = result.message;
  if (model !== request.judged.model) return new Error(`the API answered with ${model}`);
  if (stop !== 'end_turn') return new Error(`the answer stopped at ${stop ?? 'no reason'}`);
  try {
    const text = content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
    return readAnswer(JSON.parse(text), request.judged);
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

/** The usage of a result: its tokens when the API answered, else none. */
function usageOf(result: BatchResult, request: AuditRequest): RequestUsage {
  const none = { input: 0, cacheWrite: 0, cachedInput: 0, output: 0, thinking: 0 };
  if (result.type !== 'succeeded') return { model: request.judged.model, outcome: result.type, ...none };
  const { model, usage } = result.message;
  return {
    model,
    outcome: 'succeeded',
    input: usage.input_tokens ?? 0,
    cacheWrite: usage.cache_creation_input_tokens ?? 0,
    cachedInput: usage.cache_read_input_tokens ?? 0,
    output: usage.output_tokens,
    thinking: usage.output_tokens_details?.thinking_tokens ?? 0,
  };
}

const hashOf = (bodies: readonly BatchCreateParams.Request[]): string =>
  createHash('sha256').update(JSON.stringify(bodies)).digest('hex');

async function untilEnded(batches: BatchClient, id: string, wait: () => Promise<void>): Promise<void> {
  if ((await batches.retrieve(id)).processing_status === 'ended') return;
  await wait();
  await untilEnded(batches, id, wait);
}

/**
 * Sends the requests as one batch, or resumes the batch the state file names for the same requests, waits until it
 * ends and returns its results by request key with the usage of each.
 */
async function runBatch({ batches, stateFile, wait, log }: BatchSettings, requests: readonly AuditRequest[]) {
  const bodies = requests.map(batchRequest);
  const hash = hashOf(bodies);
  let id = (await readState(stateFile))[hash];
  if (id === undefined) {
    id = (await batches.create({ requests: bodies })).id;
    await writeFile(stateFile, JSON.stringify({ ...(await readState(stateFile)), [hash]: id }));
    log(`audit: batch sent with ${bodies.length} requests`);
  } else log(`audit: batch of ${bodies.length} requests resumed`);
  await untilEnded(batches, id, wait);
  const results = new Map<string, BatchResult>();
  const usage: RequestUsage[] = [];
  for await (const { custom_id: customId, result } of await batches.results(id)) {
    const request = requests[Number(customId.slice(1))];
    if (request === undefined) continue;
    results.set(request.key, result);
    usage.push(usageOf(result, request));
  }
  return { results, usage, hash };
}

/** Forgets the batches the state file names by these hashes, so the same requests in a later run go out anew. */
async function forget(stateFile: string, hashes: readonly string[]): Promise<void> {
  const state = await readState(stateFile);
  await writeFile(
    stateFile,
    JSON.stringify(Object.fromEntries(Object.entries(state).filter(([hash]) => !hashes.includes(hash)))),
  );
}

export interface BatchAuditor {
  auditor: Auditor;
  /** Forgets the batches of the calls that ended, once their audits are written. */
  forget: () => Promise<void>;
}

/**
 * An auditor that sends every request of a call as one Message Batch with the SDK's default credentials, polls until
 * it ends and sends the requests that errored once more in a new batch. A failed API call ends the call's requests
 * and is logged; the state file keeps the batches until `forget` runs after a call that ended, so a run that stops
 * before then resumes them.
 */
export function anthropicBatchAuditor(settings: BatchSettings): BatchAuditor {
  const ended: string[] = [];
  const auditor: Auditor = async (requests): Promise<AuditResults> => {
    if (requests.length === 0) return { results: new Map() };
    try {
      const first = await runBatch(settings, requests);
      const errored = requests.filter(({ key }) => first.results.get(key)?.type === 'errored');
      const second = errored.length === 0 ? undefined : await runBatch(settings, errored);
      const results = new Map(
        requests.map((request): [string, AuditAnswer | Error] => {
          const result = second?.results.get(request.key) ?? first.results.get(request.key);
          return [request.key, result === undefined ? new Error('the batch has no result') : answerOf(result, request)];
        }),
      );
      ended.push(first.hash, ...(second === undefined ? [] : [second.hash]));
      return { results, usage: { api: 'batch', requests: [...first.usage, ...(second?.usage ?? [])] } };
    } catch (error) {
      settings.log(`audit: the batch failed: ${error instanceof Error ? error.message : String(error)}`);
      return { results: new Map(), stopped: 'failures' };
    }
  };
  return { auditor, forget: () => forget(settings.stateFile, ended) };
}
