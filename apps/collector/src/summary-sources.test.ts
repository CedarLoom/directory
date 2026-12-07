import { expect, it } from 'vitest';
import { z } from 'zod';
import { createHttpClient } from './http-client.ts';
import { readSummarySources, summarySourceKey } from './summary-sources.ts';

const variablesSchema = z.object({ variables: z.record(z.string(), z.string()).optional() });

it('reuses cached skill text only for skills and still reads README.md for a plugin sharing the same id', async () => {
  const expressions: string[] = [];
  const clock = { now: () => 0, sleep: async () => undefined };
  const client = createHttpClient({
    fetch: async (_input, init) => {
      const body = variablesSchema.parse(JSON.parse(typeof init?.body === 'string' ? init.body : '{}'));
      for (const [key, value] of Object.entries(body.variables ?? {})) {
        if (key.startsWith('file')) expressions.push(value);
      }
      return Response.json({ data: { a0: { file: { text: '# Plugin README', isTruncated: false } } } });
    },
    clock,
    headers: {},
    cap: 10,
    intervalMs: 0,
    maxRetries: 0,
    maxDelayMs: 0,
    maxTotalDelayMs: 0,
    timeoutMs: 1000,
    log: () => undefined,
  });
  const sharedId = 'gh.acme.combo.plugins.combo';
  const location = { owner: 'acme', repo: 'combo', path: 'plugins/combo', ref: 'HEAD' };
  const known = new Map([[summarySourceKey('skill', sharedId), '# Skill Instructions']]);
  const texts = await readSummarySources(
    client,
    [
      { kind: 'skill', id: sharedId, location },
      { kind: 'plugin', id: sharedId, location },
    ],
    known,
  );
  expect({ texts, expressions }).toEqual({
    texts: ['# Skill Instructions', '# Plugin README'],
    expressions: ['HEAD:plugins/combo/README.md'],
  });
});
