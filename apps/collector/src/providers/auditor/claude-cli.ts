import { z } from 'zod';
import {
  type AuditAnswer,
  type AuditRequest,
  type AuditResults,
  type AuditStop,
  type Auditor,
  answerSchema,
  auditInput,
  auditSystemPrompt,
  readAnswer,
} from './contract.ts';

/** The subscription's usage cap answered, so the run starts no further request. */
class UsageLimitError extends Error {
  override name = 'UsageLimitError';
}

/** Runs `claude` with the arguments and the standard input and resolves with its standard output. */
export type RunClaude = (args: readonly string[], input: string) => Promise<string>;

const result = z.object({
  is_error: z.boolean(),
  api_error_status: z.number().nullable().optional(),
  result: z.string().optional(),
  structured_output: z.unknown().optional(),
  modelUsage: z.record(z.string(), z.unknown()).optional(),
});

const usageLimit = /usage limit|rate limit|limit reached|resets at/i;

// Failures in a row that stop the requests, as the next ones would fail alike, such as when claude cannot sign in.
const maxFailuresInRow = 5;

/** Throws on an error answer, a usage cap one apart, and on an answer of another model, which would not compare. */
function checkOutput(output: z.infer<typeof result>, model: string): void {
  if (output.is_error) {
    const message = `claude answered an error${output.api_error_status == null ? '' : ` ${output.api_error_status}`}`;
    if (output.api_error_status === 429 || usageLimit.test(output.result ?? '')) throw new UsageLimitError(message);
    throw new Error(message);
  }
  // The alias could name another model one day; an answer of another model would not compare.
  const models = Object.keys(output.modelUsage ?? {});
  if (!models.includes(model)) throw new Error(`claude answered with ${models.join(', ') || 'no model'}`);
}

/** One `claude -p` with no tools, no customizations and no saved session, at the rubric's model and effort. */
async function askClaude(run: RunClaude, request: AuditRequest): Promise<AuditAnswer> {
  const { judged } = request;
  const args = [
    '-p',
    '--model',
    judged.model,
    '--effort',
    judged.effort,
    '--safe-mode',
    '--tools',
    '',
    '--no-session-persistence',
    '--output-format',
    'json',
    '--json-schema',
    JSON.stringify(answerSchema(judged)),
    '--system-prompt',
    auditSystemPrompt(judged),
  ];
  const output = result.parse(JSON.parse(await run(args, auditInput(request))));
  checkOutput(output, judged.model);
  return readAnswer(output.structured_output, judged);
}

/**
 * An auditor that asks the local Claude Code on the user's own subscription, one `claude -p` per item, a few at once.
 * The usage cap or five failures in a row stop every later request, also those of a later call.
 */
export function claudeCliAuditor(
  run: RunClaude,
  { concurrency, log }: { concurrency: number; log: (line: string) => void },
): Auditor {
  let failuresInRow = 0;
  let stopped: AuditStop | undefined;
  return async (requests) => {
    const results: AuditResults['results'] = new Map();
    const queue = [...requests];
    const ask = async (request: AuditRequest): Promise<void> => {
      try {
        results.set(request.key, await askClaude(run, request));
        failuresInRow = 0;
      } catch (error) {
        results.set(request.key, error instanceof Error ? error : new Error(String(error)));
        failuresInRow += 1;
        if (error instanceof UsageLimitError) stopped = 'usage-limit';
        else if (failuresInRow >= maxFailuresInRow) stopped ??= 'failures';
      }
      if (results.size % 50 === 0) log(`audit: ${results.size} of ${requests.length} asked`);
    };
    const worker = async (): Promise<void> => {
      const request = queue.shift();
      if (request === undefined || stopped !== undefined) return;
      await ask(request);
      await worker();
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
    return stopped === undefined ? { results } : { results, stopped };
  };
}
