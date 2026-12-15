import { z } from 'zod';
import { count, flag, keyword, semver, share, v1Kind } from './fields.ts';
import { summaryModel } from './summary.ts';

// Each scale maps one measurement to a share of the signal's maximum points.
const v1Scales = [
  z
    .strictObject({
      type: z.literal('push-age'),
      steps: z
        .array(z.strictObject({ days: count, share }))
        .min(1)
        .refine((steps) => steps.every((step, index) => index === 0 || step.days > (steps[index - 1]?.days ?? 0)), {
          message: 'step days ascend',
        }),
    })
    .describe(
      'Days from `maintenance.pushedAt` to the run date; the share of the first step whose `days` is not exceeded, 0 past the last.',
    ),
  z
    .strictObject({
      type: z.literal('recent-commits'),
      levels: z.strictObject({ none: share, '1-4': share, '5+': share }),
    })
    .describe('`maintenance.recentCommits`; no maintenance facts give 0.'),
  z
    .strictObject({
      type: z.literal('license'),
      levels: z.strictObject({
        permissive: share,
        copyleft: share,
        'source-available': share,
        custom: share,
        none: share,
      }),
    })
    .describe(
      '`license.class`; `custom` is class `none` with a license the item states: one no SPDX id names, or an SPDX id or expression of no known class; a withheld license (`license.withheld`) is `none`.',
    ),
  z
    .strictObject({ type: z.literal('flags') })
    .describe("The maximum minus the `flagPenalties` of the record's flags, between 0 and the maximum."),
  z.strictObject({ type: z.literal('present') }).describe('A boolean in `signals`: true gives the maximum.'),
  z
    .strictObject({ type: z.literal('linear'), full: z.number(), zero: z.number() })
    .refine(({ full, zero }) => full !== zero, 'full and zero differ')
    .describe('A number in `signals`: the maximum at `full`, 0 at `zero`, linear between them.'),
  z
    .strictObject({ type: z.literal('within'), min: z.number(), max: z.number().optional() })
    .describe('A number in `signals`: the maximum between `min` and `max`, both included, else 0.'),
] as const;

const logScale = z
  .strictObject({ type: z.literal('log'), full: z.number().nonnegative(), zero: z.number().nonnegative() })
  .refine(({ full, zero }) => Math.log10(full + 1) !== Math.log10(zero + 1), 'full and zero differ on the log scale')
  .describe(
    'A non-negative number in `signals`: the maximum at `full`, 0 at `zero`, linear in log10(value + 1) between them.',
  );

// Version 5 adds the item age, so a reader of an earlier rubric never meets it.
const itemAgeScale = z
  .strictObject({ type: z.literal('item-age'), steps: v1Scales[0].shape.steps })
  .describe(
    "Days from the item's own last commit, `itemLastCommit`, else from `maintenance.pushedAt`, to the run date; the share of the first step whose `days` is not exceeded, 0 past the last.",
  );

const v1Scale = z.discriminatedUnion('type', [...v1Scales]);
const v2Scale = z.discriminatedUnion('type', [...v1Scales, logScale]);
const v5Scale = z.discriminatedUnion('type', [...v1Scales, logScale, itemAgeScale]);

const v1Group = z.enum(['maintenance', 'license', 'quality', 'token-cost', 'safety', 'evals', 'provenance']);
const v2Group = z.enum([
  'reception',
  'maintenance',
  'license',
  'quality',
  'token-cost',
  'safety',
  'evals',
  'provenance',
]);
// Version 5 adds the content group: what the item's text shows a reader, counted by fixed patterns.
const v5Group = z.enum([...v2Group.options, 'content']);

function rubricVariant<V extends 1 | 2 | 3 | 4 | 5, G extends z.ZodType, S extends z.ZodType>(
  schemaVersion: V,
  group: G,
  scale: S,
) {
  return z.strictObject({
    schemaVersion: z.literal(schemaVersion),
    kind: v1Kind,
    version: semver,
    signals: z
      .array(
        z.strictObject({
          id: keyword,
          group,
          max: z.number().positive(),
          scale,
          gate: keyword
            .optional()
            .describe('A signal of the record that must be true or above 0, else the signal gives 0.'),
        }),
      )
      .min(1),
    flagPenalties: z.array(z.strictObject({ flag, points: z.number() })),
  });
}

// Version 3 adds the high-stakes rule, so a reader of an earlier rubric never meets it.
const highStakes = z
  .strictObject({
    flag,
    maxTotal: z.number().min(0).max(100),
    proof: keyword,
    broadAccess: z.array(flag),
  })
  .describe(
    'A record with `flag` scores at most `maxTotal`, unless its `proof` signal is true and it has none of the `broadAccess` flags.',
  );

/** The effort level a model judges at. */
export const judgedEffort = z.enum(['low', 'medium', 'high']).describe('The effort level the model judges at.');

// Version 4 adds the model-judged criteria, so a reader of an earlier rubric never meets them.
const judged = z
  .strictObject({
    model: summaryModel.describe('The model that judges, as its API names it.'),
    effort: judgedEffort,
    maxInputBytes: count
      .positive()
      .describe("The UTF-8 bytes of the item's text the model reads at most; a longer text is cut there."),
    instructions: z
      .string()
      .min(1)
      .describe('The fixed instructions the model gets before the criteria, so every run asks the same.'),
    criteria: z
      .array(
        z.strictObject({
          id: keyword,
          // Points are kept in hundredths, so a maximum in finer steps could sum past 100.
          max: z
            .number()
            .positive()
            .refine((max) => max === Math.round(max * 100) / 100, 'a maximum in hundredths'),
          question: z.string().min(1).describe('The question the model answers with yes, partly or no.'),
        }),
      )
      .min(1)
      .refine((criteria) => new Set(criteria.map(({ id }) => id)).size === criteria.length, 'criterion ids are unique')
      .refine(
        (criteria) => Math.round(criteria.reduce((sum, { max }) => sum + max, 0) * 100) === 10_000,
        'the maximum points of the criteria add up to 100',
      ),
  })
  .describe(
    "The criteria a model judges from the item's text, scored apart from the signals: yes gives the maximum, partly half and no 0.",
  );

/** `rubrics/<kind>/<version>.json`: the signals of one kind with their maximum points, scales and the flag penalties. */
export const rubricFile = z
  .discriminatedUnion('schemaVersion', [
    rubricVariant(1, v1Group, v1Scale),
    rubricVariant(2, v2Group, v2Scale),
    rubricVariant(3, v2Group, v2Scale).extend({ highStakes }),
    rubricVariant(4, v2Group, v2Scale).extend({ highStakes: highStakes.optional(), judged }),
    rubricVariant(5, v5Group, v5Scale).extend({ highStakes: highStakes.optional(), judged }),
  ])
  .refine(({ signals }) => new Set(signals.map(({ id }) => id)).size === signals.length, 'signal ids are unique')
  .refine(
    // Points are kept in hundredths, so the sum is compared in them.
    ({ signals }) => Math.round(signals.reduce((sum, { max }) => sum + max, 0) * 100) === 10_000,
    'the maximum points add up to 100',
  )
  .refine(
    ({ signals, flagPenalties }) =>
      flagPenalties.length === 0 || signals.some(({ scale: { type } }) => type === 'flags'),
    'flag penalties need a flags signal',
  );

export type Rubric = z.infer<typeof rubricFile>;

/** A rubric's model-judged criteria. */
export type JudgedCriteria = z.infer<typeof judged>;
