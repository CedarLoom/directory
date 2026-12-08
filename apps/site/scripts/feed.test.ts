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
]);

it('has an entry for an added item and a changed total, and none for an unchanged item or a rubric-only change', () => {
  const rows: Row[] = [
    { ...base, kind: 'skill', id: 'gh.a.new', name: 'new <one>' },
    { ...base, kind: 'plugin', id: 'gh.a.changed', name: 'changed' },
    { ...base, kind: 'mcp-server', id: 'io.github.a.same', name: 'same' },
    { ...base, kind: 'skill', id: 'gh.a.rubric', name: 'rubric' },
  ];
  const feed = atomFeed({
    rows,
    histories,
    runAt: '2026-12-08T03:00:00Z',
    license: 'MIT',
    site: 'https://cedarloom.github.io/directory/',
  });
  const entries = feed.split('\n').filter((line) => line.startsWith('<entry>'));
  expect(entries).toEqual([
    '<entry><id>tag:cedarloom.github.io,2026-12-08:directory/skill/gh.a.new</id>' +
      '<title>new &lt;one&gt; (skill): added</title><updated>2026-12-08T03:00:00Z</updated>' +
      '<link rel="alternate" type="text/html" href="https://cedarloom.github.io/directory/skill/gh.a.new/"/>' +
      '<category term="skill"/><content type="text">Score 71 by rubric 1.1.0 for the skill new &lt;one&gt;.</content>' +
      '</entry>',
    '<entry><id>tag:cedarloom.github.io,2026-12-08:directory/plugin/gh.a.changed</id>' +
      '<title>changed (plugin): score 60 to 64</title><updated>2026-12-08T03:00:00Z</updated>' +
      '<link rel="alternate" type="text/html" href="https://cedarloom.github.io/directory/plugin/gh.a.changed/"/>' +
      '<category term="plugin"/><content type="text">Score 64 by rubric 1.1.0 for the plugin changed.</content>' +
      '</entry>',
  ]);
  expect(feed).toContain(
    '<rights>The data is released under the MIT license: https://cedarloom.github.io/directory/data/v1/LICENSE</rights>',
  );
});
