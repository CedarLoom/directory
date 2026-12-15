import type { JudgedCriteria } from '@directory/contracts';
import { z } from 'zod';

/**
 * What an auditor asks the model of one item: the rubric's judged criteria and the item's text, cut to the rubric's
 * input cap, and on a second request the rules the reasons of the first answer broke. The key names the item.
 */
export interface AuditRequest {
  key: string;
  kind: 'skill' | 'plugin';
  judged: JudgedCriteria;
  text: string;
  note?: string;
}

export type AuditAnswer =
  | { answers: Record<string, { answer: 'yes' | 'partly' | 'no'; reason: string }> }
  | { unjudged: true };

/** Why an auditor started no further request. */
export type AuditStop = 'usage-limit' | 'failures';

/** The outcome and tokens of one API request; the API bills no token of a request it did not answer. */
export interface RequestUsage {
  model: string;
  outcome: 'succeeded' | 'errored' | 'expired' | 'canceled';
  input: number;
  cacheWrite: number;
  cachedInput: number;
  output: number;
  thinking: number;
}

/** The API requests of an auditor that pays per token, and the API that sets their price. */
export interface AuditUsage {
  api: 'batch' | 'standard';
  requests: RequestUsage[];
}

/**
 * The answer or the failure of each request by its key; a request without one was not sent, as the auditor stopped
 * before it. An auditor on the API also gives the usage of its requests.
 */
export interface AuditResults {
  results: Map<string, AuditAnswer | Error>;
  stopped?: AuditStop;
  usage?: AuditUsage;
}

/** Asks the model for the audit of each request, by one of the providers beside this file. */
export type Auditor = (requests: readonly AuditRequest[]) => Promise<AuditResults>;

/** The fixed instructions and the criteria, which together make the system prompt. */
export function auditSystemPrompt({ instructions, criteria }: JudgedCriteria): string {
  return [instructions, '', 'Criteria:', ...criteria.map(({ id, question }) => `- ${id}: ${question}`)].join('\n');
}

/** The user message: the item's text in its tag, with the note of a second request after it. */
export const auditInput = ({ kind, text, note }: AuditRequest): string =>
  `<item kind="${kind}">\n${text}\n</item>${note === undefined ? '' : `\n${note}`}`;

/** The JSON Schema of the answer: whether the text can be judged, and an answer and a reason for every criterion. */
export function answerSchema({ criteria }: JudgedCriteria) {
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

const structuredAnswer = z.object({
  judgeable: z.boolean(),
  answers: z.record(z.string(), z.object({ answer: z.enum(['yes', 'partly', 'no']), reason: z.string() })),
});

/** The audit of a structured answer; throws on an answer of another shape or without every criterion. */
export function readAnswer(output: unknown, { criteria }: JudgedCriteria): AuditAnswer {
  const answer = structuredAnswer.parse(output);
  if (!answer.judgeable) return { unjudged: true };
  const missing = criteria.filter(({ id }) => answer.answers[id] === undefined);
  if (missing.length > 0) throw new Error(`the answer lacks ${missing.map(({ id }) => id).join(', ')}`);
  return { answers: answer.answers };
}
