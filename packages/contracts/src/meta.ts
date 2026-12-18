import { z } from 'zod';
import { count, dateTime, kind, metaV2SourceId, recordKind, semver, sourceId, v1Kind, v1SourceId } from './fields.ts';

/** The run's time, license, versions and counts, with one key per kind of `kinds`. */
function runFields(kinds: typeof v1Kind | typeof kind | typeof recordKind) {
  return {
    runAt: dateTime,
    license: z.literal('MIT').describe('The license of the data folder, whose LICENSE file holds its text.'),
    schemaVersions: z.record(kinds, z.int().positive()),
    rubricVersions: z.record(kinds, semver),
    stats: z.strictObject({
      requests: count,
      itemsByKind: z.record(kinds, count),
      otherSourceKinds: count,
    }),
  };
}

/** `meta.json`: the only file that changes on a run without upstream changes. */
export const metaFile = z.discriminatedUnion('schemaVersion', [
  z.strictObject({
    schemaVersion: z.literal(1),
    ...runFields(v1Kind),
    sources: z.array(z.strictObject({ id: v1SourceId, readAt: dateTime })),
  }),
  z.strictObject({
    schemaVersion: z.literal(2),
    ...runFields(v1Kind),
    sources: z.array(z.strictObject({ id: metaV2SourceId, readAt: dateTime })),
  }),
  // Version 3 names only the kinds the Directory writes records of.
  z.strictObject({
    schemaVersion: z.literal(3),
    ...runFields(kind),
    sources: z.array(z.strictObject({ id: metaV2SourceId, readAt: dateTime })),
  }),
  // Version 4 adds the source `codex-marketplace`.
  z.strictObject({
    schemaVersion: z.literal(4),
    ...runFields(kind),
    sources: z.array(z.strictObject({ id: sourceId, readAt: dateTime })),
  }),
  // Version 5 adds the kind `extension`, which has a schema version and a count but no rubric.
  z.strictObject({
    schemaVersion: z.literal(5),
    ...runFields(recordKind),
    rubricVersions: z.record(kind, semver),
    sources: z.array(z.strictObject({ id: sourceId, readAt: dateTime })),
  }),
]);
