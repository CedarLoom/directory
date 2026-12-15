import { z } from 'zod';

const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/);
const keyCheck = sha256Hex.describe(
  'The HMAC-SHA-256 of the text `exclusions` under the key, which tells a wrong key; required with the first hash.',
);
const hashesDescription = 'The HMAC-SHA-256 of each excluded id under the secret exclusions key, as lowercase hex.';

/**
 * `curation/exclusions.json`: a keyed hash of each id the collector leaves out, with every item whose container is one
 * of them, so the public file names no item and cannot be matched against the ids of earlier published data.
 */
// Version 2 stays as published; version 3 splits into two strict objects so the JSON Schema holds the rule too: a non-empty hashes list requires keyCheck.
export const exclusionsFile = z.union([
  z.strictObject({
    schemaVersion: z.literal(2),
    keyCheck: keyCheck.optional(),
    hashes: z.array(sha256Hex).describe(hashesDescription),
  }),
  z.strictObject({
    schemaVersion: z.literal(3),
    keyCheck: keyCheck.optional(),
    hashes: z.array(sha256Hex).max(0).describe(hashesDescription),
  }),
  z.strictObject({
    schemaVersion: z.literal(3),
    keyCheck,
    hashes: z.array(sha256Hex).min(1).describe(hashesDescription),
  }),
]);
