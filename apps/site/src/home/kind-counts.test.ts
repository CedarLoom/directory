import { expect, it } from 'vitest';
import type { MetaFile } from '../data-types.ts';
import { kindCounts } from './kind-counts.ts';

const run = { runAt: '2026-11-16T03:17:42Z', license: 'MIT' as const, sources: [] };
const rubricVersions = { marketplace: '1.1.0', plugin: '5.4.0', skill: '5.4.0' };

it('the kind filter lists extension with its count, and none from a meta.json before extensions', () => {
  const current: MetaFile = {
    schemaVersion: 5,
    ...run,
    schemaVersions: { marketplace: 2, plugin: 13, skill: 18, extension: 1 },
    rubricVersions,
    stats: { requests: 1, itemsByKind: { marketplace: 0, plugin: 3, skill: 4, extension: 2 }, otherSourceKinds: 0 },
  };
  const earlier: MetaFile = {
    schemaVersion: 4,
    ...run,
    schemaVersions: { marketplace: 2, plugin: 13, skill: 18 },
    rubricVersions,
    stats: { requests: 1, itemsByKind: { marketplace: 0, plugin: 3, skill: 4 }, otherSourceKinds: 0 },
  };
  expect([kindCounts(current), kindCounts(earlier)]).toEqual([
    [
      { kind: 'skill', count: 4 },
      { kind: 'plugin', count: 3 },
      { kind: 'extension', count: 2 },
    ],
    [
      { kind: 'skill', count: 4 },
      { kind: 'plugin', count: 3 },
      { kind: 'extension', count: 0 },
    ],
  ]);
});
