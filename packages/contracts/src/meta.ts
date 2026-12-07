import { z } from 'zod';
import { count, dateTime, kind, semver, sourceId, v1SourceId } from './fields.ts';

const shared = {
  runAt: dateTime,
  license: z.literal('MIT').describe('The license of the data folder, whose LICENSE file holds its text.'),
  schemaVersions: z.record(kind, z.int().positive()),
  rubricVersions: z.record(kind, semver),
  stats: z.strictObject({
    requests: count,
    itemsByKind: z.record(kind, count),
    otherSourceKinds: count,
  }),
};

/** `meta.json`: the only file that changes on a run without upstream changes. */
export const metaFile = z.discriminatedUnion('schemaVersion', [
  z.strictObject({
    schemaVersion: z.literal(1),
    ...shared,
    sources: z.array(z.strictObject({ id: v1SourceId, readAt: dateTime })),
  }),
  z.strictObject({
    schemaVersion: z.literal(2),
    ...shared,
    sources: z.array(z.strictObject({ id: sourceId, readAt: dateTime })),
  }),
]);
