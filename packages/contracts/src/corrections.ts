import { z } from 'zod';
import { date, itemId, v1Kind } from './fields.ts';

/** `curation/corrections.json`: the score history points that a measurement error produced. */
export const correctionsFile = z.strictObject({
  schemaVersion: z.literal(1),
  points: z
    .array(
      z.strictObject({
        kind: v1Kind,
        id: itemId,
        date,
        total: z.int().min(0).max(100).describe('The wrong total, so a later entry of the same date stays unmarked.'),
      }),
    )
    .describe('Each history entry to mark as a measurement error, by its item, date and total.'),
});

export type CorrectionsFile = z.infer<typeof correctionsFile>;
