import { z } from 'zod';
import { date, itemId, semver, v1Kind } from './fields.ts';

const entry = z.strictObject({
  date,
  rubric: semver,
  total: z.int().min(0).max(100).describe('The score total rounded to an integer.'),
});

/** `history/<kind>/<id>.json`: one entry per change of the rounded total or the rubric version, oldest first. */
export const historyFile = z.discriminatedUnion('schemaVersion', [
  z.strictObject({ schemaVersion: z.literal(1), id: itemId, kind: v1Kind, entries: z.array(entry) }),
  z.strictObject({
    schemaVersion: z.literal(2),
    id: itemId,
    kind: v1Kind,
    entries: z.array(
      entry.extend({
        measurementError: z
          .literal(true)
          .optional()
          .describe('The total came from a measurement error that a later run corrects; the entry stays as published.'),
      }),
    ),
  }),
]);

export type HistoryFile = z.infer<typeof historyFile>;
