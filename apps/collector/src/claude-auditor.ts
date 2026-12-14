import type { JudgedCriteria } from '@directory/contracts';
import { z } from 'zod';

/**
 * What the auditor asks the model: the rubric's judged criteria and the item's text, cut to the rubric's input cap, and
 * on a second request the rules the reasons of the first answer broke.
 */
interface AuditRequest {
  kind: 'skill' | 'plugin';
  judged: JudgedCriteria;
  text: string;
  note?: string;
}

export type AuditAnswer =
  | { answers: Record<string, { answer: 'yes' | 'partly' | 'no'; reason: string }> }
  | { unjudged: true };

export type Auditor = (request: AuditRequest) => Promise<AuditAnswer>;

/** The subscription's usage cap answered, so the run starts no further request. */
export class UsageLimitError extends Error {
  override name = 'UsageLimitError';
}

/** Runs `claude` with the arguments and the standard input and resolves with its standard output. */
export type RunClaude = (args: readonly string[], input: string) => Promise<string>;

/** The fixed instructions and the criteria, which together make the system prompt. */
function auditSystemPrompt({ instructions, criteria }: JudgedCriteria): string {
  return [instructions, '', 'Criteria:', ...criteria.map(({ id, question }) => `- ${id}: ${question}`)].join('\n');
}

function answerSchema({ criteria }: JudgedCriteria) {
  const answer = {
    type: 'object',
    properties: { answer: { type: 'string', enum: ['yes', 'partly', 'no'] }, reason: { type: 'string' } },
    required: ['answer', 'reason'],
    additionalProperties: false,
  };
  return {
    type: 'object',
    properties: {
      judgeable: { type: 'boolean' },
      answers: {
        type: 'object',
        properties: Object.fromEntries(criteria.map(({ id }) => [id, answer])),
        required: criteria.map(({ id }) => id),
        additionalProperties: false,
      },
    },
    required: ['judgeable', 'answers'],
    additionalProperties: false,
  };
}

const result = z.object({
  is_error: z.boolean(),
  api_error_status: z.number().nullable().optional(),
  result: z.string().optional(),
  structured_output: z.unknown().optional(),
  modelUsage: z.record(z.string(), z.unknown()).optional(),
});

const usageLimit = /usage limit|rate limit|limit reached|resets at/i;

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

/**
 * An auditor that asks the local Claude Code on the user's own subscription, one `claude -p` per item, with no tools,
 * no customizations and no saved session, at the rubric's model and effort.
 */
export function claudeAuditor(run: RunClaude): Auditor {
  return async ({ kind, judged, text, note }) => {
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
    const output = result.parse(
      JSON.parse(await run(args, `<item kind="${kind}">\n${text}\n</item>${note === undefined ? '' : `\n${note}`}`)),
    );
    checkOutput(output, judged.model);
    const answer = z
      .object({
        judgeable: z.boolean(),
        answers: z.record(z.string(), z.object({ answer: z.enum(['yes', 'partly', 'no']), reason: z.string() })),
      })
      .parse(output.structured_output);
    if (!answer.judgeable) return { unjudged: true };
    const missing = judged.criteria.filter(({ id }) => answer.answers[id] === undefined);
    if (missing.length > 0) throw new Error(`the answer lacks ${missing.map(({ id }) => id).join(', ')}`);
    return { answers: answer.answers };
  };
}
