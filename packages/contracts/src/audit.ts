import { z } from 'zod';
import { dateTime, itemId, keyword, semver } from './fields.ts';
import { summaryModel, summaryText } from './summary.ts';

const answer = z.strictObject({
  answer: z.enum(['yes', 'partly', 'no']),
  reason: summaryText
    .optional()
    .describe('Why the model gave its answer, with the rules of a summary text; absent when its words broke them.'),
});

const judgment = {
  model: summaryModel.describe('The model that judged, as its API names it.'),
  rubricVersion: semver.describe('The rubric whose criteria the model judged.'),
  judgedAt: dateTime,
};

export const itemAudit = z
  .strictObject({
    ...judgment,
    answers: z.record(keyword, answer).describe('The answer to each model-judged criterion of the rubric, by its id.'),
  })
  .describe(
    "The model's answers to the model-judged criteria of the rubric that scored the item, from its text at the rated commit.",
  );

export type ItemAudit = z.infer<typeof itemAudit>;

/** `audits/<kind>/<id>.json`: the model's judgment of one item's text, which a run attaches while the text is the same. */
export const auditFile = z
  .strictObject({
    schemaVersion: z.literal(1),
    kind: z.enum(['skill', 'plugin']),
    id: itemId,
    inputHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .describe('The content hash of the text the model read, after it was cut to the rubric input cap.'),
    ...judgment,
    answers: itemAudit.shape.answers.optional(),
    unjudged: z
      .literal(true)
      .optional()
      .describe('The model answered that it could not judge the text, so the same text is not sent again.'),
  })
  .refine(({ answers, unjudged }) => (answers === undefined) !== (unjudged === undefined), {
    message: 'An audit holds answers or unjudged.',
  });

export type AuditFile = z.infer<typeof auditFile>;
