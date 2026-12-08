import { expect, it } from 'vitest';
import type { HistoryFile, Row } from '../src/data-types.ts';
import { atomFeed } from './feed.ts';

const base: Omit<Extract<Row, { kind: 'plugin' }>, 'id' | 'kind' | 'name'> = {
  licenseClass: 'permissive',
  fit: 'overlaps',
  listedOfficial: false,
  archived: false,
  flagCount: 0,
  tags: [],
};

function history(kind: HistoryFile['kind'], id: string, entries: HistoryFile['entries']): HistoryFile {
  return { schemaVersion: 2, id, kind, entries };
}

const histories = new Map([
  ['skill/gh.a.new', history('skill', 'gh.a.new', [{ date: '2026-12-08', rubric: '1.1.0', total: 71 }])],
  [
    'plugin/gh.a.changed',
    history('plugin', 'gh.a.changed', [
      { date: '2026-11-01', rubric: '1.1.0', total: 60 },
      { date: '2026-12-08', rubric: '1.1.0', total: 64 },
    ]),
  ],
  [
    'mcp-server/io.github.a.same',
    history('mcp-server', 'io.github.a.same', [{ date: '2026-11-01', rubric: '1.0.0', total: 80 }]),
  ],
  [
    'skill/gh.a.rubric',
    history('skill', 'gh.a.rubric', [
      { date: '2026-11-01', rubric: '1.0.0', total: 50 },
      { date: '2026-12-08', rubric: '1.1.0', total: 50 },
    ]),
  ],
  // A second run on 2026-12-08 replaced its total 64 by 60, the total of the history's entry before.
  ['plugin/gh.a.reverted', history('plugin', 'gh.a.reverted', [{ date: '2026-11-01', rubric: '1.1.0', total: 60 }])],
]);

it('has an entry for an added item and a changed total, and none for an unchanged item or a rubric-only change', () => {
  const rows: Row[] = [
    { ...base, kind: 'skill', id: 'gh.a.new', name: 'new' },
    { ...base, kind: 'plugin', id: 'gh.a.changed', name: 'changed' },
    { ...base, kind: 'mcp-server', id: 'io.github.a.same', name: 'same' },
    { ...base, kind: 'skill', id: 'gh.a.rubric', name: 'rubric' },
    { ...base, kind: 'plugin', id: 'gh.a.reverted', name: 'reverted' },
  ];
  const previous: Row[] = [
    { ...base, kind: 'plugin', id: 'gh.a.changed', name: 'changed', score: 60.2 },
    { ...base, kind: 'mcp-server', id: 'io.github.a.same', name: 'same', score: 79.6 },
    { ...base, kind: 'skill', id: 'gh.a.rubric', name: 'rubric', score: 50 },
    { ...base, kind: 'plugin', id: 'gh.a.reverted', name: 'reverted', score: 64 },
  ];
  const feed = atomFeed({
    rows,
    previous,
    histories,
    runAt: '2026-12-08T03:00:00Z',
    license: 'MIT',
    site: 'https://cedarloom.github.io/directory/',
  });
  const entries = feed.split('\n').filter((line) => line.startsWith('<entry>'));
  expect(
    entries.map((entry) => [...entry.matchAll(/<id>([^<]+)<|href="([^"]+)"/g)].map((match) => match[1] ?? match[2])),
  ).toEqual([
    [
      'tag:cedarloom.github.io,2026-12-08:directory/skill/gh.a.new',
      'https://cedarloom.github.io/directory/skill/gh.a.new/',
    ],
    [
      'tag:cedarloom.github.io,2026-12-08:directory/plugin/gh.a.changed',
      'https://cedarloom.github.io/directory/plugin/gh.a.changed/',
    ],
    [
      'tag:cedarloom.github.io,2026-12-08:directory/plugin/gh.a.reverted',
      'https://cedarloom.github.io/directory/plugin/gh.a.reverted/',
    ],
  ]);
  expect(feed).toContain('<link rel="license" href="https://cedarloom.github.io/directory/data/v1/LICENSE"/>');
});
