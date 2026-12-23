import { expect, it } from 'vitest';
import { publication } from './publication.ts';
import type { RunReport } from './run-report.ts';

const license = 'MIT License';
const none = { marketplace: 0, plugin: 0, skill: 0, extension: 0 };
const report: RunReport = {
  format: 'directory-run-report',
  schemaVersion: 17,
  runAt: '2026-11-23T06:00:00Z',
  requests: 0,
  refused: 0,
  excluded: 0,
  discovered: { ...none, skill: 1 },
  items: { ...none, skill: 1 },
  summaries: {
    model: 'claude-haiku-5-5',
    calls: 0,
    generated: 0,
    gained: 0,
    reused: 0,
    kept: 0,
    dropped: 0,
    droppedByRule: {},
    truncated: 0,
  },
  skillsSh: { entries: 0, unreadPages: 0 },
  lineFlags: {
    counts: {
      'injection-phrase': 0,
      'hidden-html-comment': 0,
      'remote-instruction': 0,
      'credential-access': 0,
      'prompt-capture': 0,
      'weakens-guardrails': 0,
      telemetry: 0,
      'paid-promotion': 0,
    },
    flagged: [],
  },
  pluginFlags: {
    'hidden-unicode': 0,
    'pipe-to-shell': 0,
    'permission-bypass': 0,
    'injection-phrase': 0,
    'hidden-html-comment': 0,
    'remote-instruction': 0,
    'credential-access': 0,
    'prompt-capture': 0,
    'weakens-guardrails': 0,
    telemetry: 0,
    'paid-promotion': 0,
  },
};

/** The files of one item: its record, which points to the popularity file of its repository, and its history. */
function itemFiles(kind: string, id: string, repository: string, container?: string): [string, string][] {
  const stars = { signal: 'stars', ref: repository, scope: 'repository', source: 'github' };
  const record = { id, kind, container, provenance: ['github'], popularity: [stars] };
  return [
    [`records/${kind}/${id}.json`, JSON.stringify(record)],
    [`history/${kind}/${id}.json`, JSON.stringify({ id, kind, entries: [] })],
  ];
}

const popularity = (repository: string): [string, string] => [`popularity/${repository}.json`, '{}'];

// One skill stays; a skill of the same repository and a plugin are excluded; an agent left the index without exclusion.
const candidate = new Map([
  ...itemFiles('skill', 'gh.acme.skills.kept', 'gh.acme.skills'),
  popularity('gh.acme.skills'),
  ['index.json', '{}'],
]);
const published = new Map([
  ...candidate,
  ...itemFiles('skill', 'gh.acme.skills.dropped', 'gh.acme.skills'),
  ...itemFiles('plugin', 'gh.acme.tool', 'gh.acme.tool'),
  popularity('gh.acme.tool'),
  ...itemFiles('agent', 'gh.acme.helper', 'gh.acme.helper'),
  popularity('gh.acme.helper'),
]);
const { removed } = publication(candidate, published, report, {
  excluded: new Set(['gh.acme.skills.dropped', 'gh.acme.tool']),
  license,
  corrections: [],
});

it('removes the record, history and popularity file of an excluded item whose id is its repository', () =>
  expect(removed.filter((path) => path.includes('gh.acme.tool'))).toEqual([
    'records/plugin/gh.acme.tool.json',
    'history/plugin/gh.acme.tool.json',
    'popularity/gh.acme.tool.json',
  ]));

const slice = (path: string): [string, string] => [path, '{}'];

it('removes the slice of a tag that no item of the run has any more', () => {
  const run = new Map([slice('kinds/skill.json'), slice('tags/docs.json'), ['index.json', '{}']]);
  const before = new Map([...run, slice('tags/review.json')]);
  const nothingExcluded = { excluded: new Set<string>(), license, corrections: [] };
  expect(publication(run, before, report, nothingExcluded).removed).toEqual(['tags/review.json']);
});

it('removes the record of an item that left the index and keeps its history and popularity file', () =>
  expect(removed.filter((path) => path.includes('gh.acme.helper'))).toEqual(['records/agent/gh.acme.helper.json']));

it('keeps the popularity file of an excluded item while an item that stays points to it', () =>
  expect(removed.filter((path) => path.includes('gh.acme.skills'))).toEqual([
    'records/skill/gh.acme.skills.dropped.json',
    'history/skill/gh.acme.skills.dropped.json',
  ]));

it('removes the history and popularity file of an item in an excluded repository', () => {
  const files = new Map([...itemFiles('skill', 'gh.acme.tool.lint', 'gh.acme.tool'), popularity('gh.acme.tool')]);
  expect(
    publication(candidate, files, report, { excluded: new Set(['gh.acme.tool']), license, corrections: [] }).removed,
  ).toEqual([
    'records/skill/gh.acme.tool.lint.json',
    'history/skill/gh.acme.tool.lint.json',
    'popularity/gh.acme.tool.json',
  ]);
});

it('removes the history an item kept after it left the index once its repository is excluded', () => {
  const files = new Map([['history/skill/gh.acme.tool.lint.json', '{}']]);
  expect(
    publication(candidate, files, report, { excluded: new Set(['gh.acme.tool']), license, corrections: [] }).removed,
  ).toEqual(['history/skill/gh.acme.tool.lint.json']);
});

it('keeps a file outside the data layout whose name is an excluded id', () => {
  const files = new Map([['notes/gh.acme.tool.json', '{}']]);
  expect(
    publication(candidate, files, report, { excluded: new Set(['gh.acme.tool']), license, corrections: [] }).removed,
  ).toEqual([]);
});

type Departure = { since: string; ids: string[] };
const departuresText = (files: Record<string, Departure>) => JSON.stringify({ schemaVersion: 1, files });

it('dates the files kept for an item that left the index and forgets an item that returned', () => {
  const before = departuresText({ 'history/skill/gh.acme.skills.kept.json': { since: '2026-11-01', ids: [] } });
  const { files } = publication(candidate, new Map([...published, ['departures.json', before]]), report, {
    excluded: new Set(),
    license,
    corrections: [],
  });
  expect(JSON.parse(files.get('departures.json') ?? '')).toEqual({
    schemaVersion: 1,
    files: {
      'history/agent/gh.acme.helper.json': { since: '2026-11-23', ids: ['gh.acme.helper'] },
      'history/plugin/gh.acme.tool.json': { since: '2026-11-23', ids: ['gh.acme.tool'] },
      'history/skill/gh.acme.skills.dropped.json': { since: '2026-11-23', ids: ['gh.acme.skills'] },
      'popularity/gh.acme.helper.json': { since: '2026-11-23', ids: [] },
      'popularity/gh.acme.tool.json': { since: '2026-11-23', ids: [] },
    },
  });
});

/** Publishes a run without the item of `files`, then a week later a run that excludes `excludedId`. */
function excludeAfterDeparture(files: [string, string][], excludedId: string): string[] {
  const left = publication(candidate, new Map(files), report, { excluded: new Set(), license, corrections: [] });
  const departed = new Map([...files.filter(([path]) => !path.startsWith('records/')), ...left.files]);
  return publication(
    candidate,
    departed,
    { ...report, runAt: '2026-11-30T06:00:00Z' },
    {
      excluded: new Set([excludedId]),
      license,
      corrections: [],
    },
  ).removed;
}

it('removes the history an item kept after it left the index once its container is excluded', () => {
  const files = itemFiles('skill', 'gh.acme.tools.lint.skills.check', 'gh.acme.tools', 'gh.acme.tools.lint');
  expect(excludeAfterDeparture(files, 'gh.acme.tools.lint')).toEqual([
    'history/skill/gh.acme.tools.lint.skills.check.json',
  ]);
});

it('removes the history and popularity file an MCP server kept after it left the index once its repository is excluded', () =>
  expect(
    excludeAfterDeparture(
      [...itemFiles('mcp-server', 'io.github.acme.weather', 'gh.acme.weather'), popularity('gh.acme.weather')],
      'gh.acme.weather',
    ),
  ).toEqual(['history/mcp-server/io.github.acme.weather.json', 'popularity/gh.acme.weather.json']));

// Two skills of one repository: the first leaves the index, the second is excluded by its id.
const [leaving, excludedSkill] = [
  itemFiles('skill', 'gh.acme.kit.a', 'gh.acme.kit'),
  itemFiles('skill', 'gh.acme.kit.b', 'gh.acme.kit'),
];
const kit = new Map([...leaving, ...excludedSkill, popularity('gh.acme.kit')]);
const excludeSkill = { excluded: new Set(['gh.acme.kit.b']), license, corrections: [] };

it('keeps the popularity file when one item of its repository leaves the index and another is excluded, in one run or in two', () => {
  const oneRun = publication(candidate, kit, report, excludeSkill).removed;
  const withSkill = new Map([...candidate, ...excludedSkill, popularity('gh.acme.kit')]);
  const left = publication(withSkill, kit, report, { excluded: new Set(), license, corrections: [] });
  const afterLeft = new Map([...withSkill, ...leaving.filter(([path]) => path.startsWith('history/')), ...left.files]);
  const twoRuns = publication(candidate, afterLeft, { ...report, runAt: '2026-11-30T06:00:00Z' }, excludeSkill).removed;
  expect({ oneRun, twoRuns }).toEqual({
    oneRun: [
      'records/skill/gh.acme.kit.a.json',
      'records/skill/gh.acme.kit.b.json',
      'history/skill/gh.acme.kit.b.json',
    ],
    twoRuns: ['records/skill/gh.acme.kit.b.json', 'history/skill/gh.acme.kit.b.json'],
  });
});

it('keeps the popularity file of an item excluded by its id, the only item of its repository', () =>
  expect(
    publication(candidate, new Map([...excludedSkill, popularity('gh.acme.kit')]), report, excludeSkill).removed,
  ).toEqual(['records/skill/gh.acme.kit.b.json', 'history/skill/gh.acme.kit.b.json']));

it('removes the history and popularity file of an item 90 days after it left the index', () => {
  const files = new Map([
    ['history/agent/gh.acme.old.json', '{}'],
    ['popularity/gh.acme.old.json', '{}'],
    ['history/agent/gh.acme.recent.json', '{}'],
    [
      'departures.json',
      departuresText({
        'history/agent/gh.acme.old.json': { since: '2026-08-25', ids: [] },
        'popularity/gh.acme.old.json': { since: '2026-08-25', ids: [] },
        'history/agent/gh.acme.recent.json': { since: '2026-08-26', ids: [] },
      }),
    ],
  ]);
  const { files: written, removed: expired } = publication(candidate, files, report, {
    excluded: new Set(),
    license,
    corrections: [],
  });
  expect({ expired, departures: JSON.parse(written.get('departures.json') ?? '').files }).toEqual({
    expired: ['history/agent/gh.acme.old.json', 'popularity/gh.acme.old.json'],
    departures: { 'history/agent/gh.acme.recent.json': { since: '2026-08-26', ids: [] } },
  });
});

it('dates the files of an item from the run when a stopped publish left their earlier date beside an index that uses them', () => {
  const files = new Map([
    ...itemFiles('agent', 'gh.acme.back', 'gh.acme.back'),
    popularity('gh.acme.back'),
    [
      'departures.json',
      departuresText({
        'history/agent/gh.acme.back.json': { since: '2026-08-25', ids: [] },
        'popularity/gh.acme.back.json': { since: '2026-08-25', ids: [] },
      }),
    ],
  ]);
  const { files: written, removed: gone } = publication(candidate, files, report, {
    excluded: new Set(),
    license,
    corrections: [],
  });
  expect({ gone, departures: JSON.parse(written.get('departures.json') ?? '').files }).toEqual({
    gone: ['records/agent/gh.acme.back.json'],
    departures: {
      'history/agent/gh.acme.back.json': { since: '2026-11-23', ids: ['gh.acme.back'] },
      'popularity/gh.acme.back.json': { since: '2026-11-23', ids: [] },
    },
  });
});

it('marks a history entry of a correction by its date and total and leaves a later total of that date unmarked', () => {
  const path = 'history/skill/gh.acme.skills.kept.json';
  const entries = [
    { date: '2026-11-02', rubric: '1.0.0', total: 81 },
    { date: '2026-11-16', rubric: '1.0.0', total: 40 },
    { date: '2026-11-17', rubric: '1.0.0', total: 79 },
  ];
  const run = new Map([
    ...candidate,
    [path, JSON.stringify({ schemaVersion: 1, id: 'gh.acme.skills.kept', kind: 'skill', entries })],
  ]);
  const corrections = [
    { kind: 'skill' as const, id: 'gh.acme.skills.kept', date: '2026-11-16', total: 40 },
    { kind: 'skill' as const, id: 'gh.acme.skills.kept', date: '2026-11-17', total: 38 },
  ];
  const { files } = publication(run, published, report, { excluded: new Set(), license, corrections });
  expect(JSON.parse(files.get(path) ?? '')).toEqual({
    schemaVersion: 2,
    id: 'gh.acme.skills.kept',
    kind: 'skill',
    entries: [
      { date: '2026-11-02', rubric: '1.0.0', total: 81 },
      { date: '2026-11-16', rubric: '1.0.0', total: 40, measurementError: true },
      { date: '2026-11-17', rubric: '1.0.0', total: 79 },
    ],
  });
});

it('marks the history an item kept after it left the index and reports a correction that names no entry', () => {
  const path = 'history/agent/gh.acme.helper.json';
  const entries = [{ date: '2026-11-16', rubric: '1.0.0', total: 40 }];
  const kept = new Map([
    ...published,
    [path, JSON.stringify({ schemaVersion: 1, id: 'gh.acme.helper', kind: 'agent', entries })],
  ]);
  const corrections = [
    { kind: 'agent' as const, id: 'gh.acme.helper', date: '2026-11-16', total: 40 },
    { kind: 'agent' as const, id: 'gh.acme.helper', date: '2026-11-16', total: 39 },
  ];
  const { files, uncorrected } = publication(candidate, kept, report, { excluded: new Set(), license, corrections });
  expect({ history: JSON.parse(files.get(path) ?? ''), uncorrected }).toEqual({
    history: {
      schemaVersion: 2,
      id: 'gh.acme.helper',
      kind: 'agent',
      entries: [{ date: '2026-11-16', rubric: '1.0.0', total: 40, measurementError: true }],
    },
    uncorrected: [{ kind: 'agent', id: 'gh.acme.helper', date: '2026-11-16', total: 39 }],
  });
});

it('keeps a published mark when a later run brings the same history without it', () => {
  const path = 'history/skill/gh.acme.skills.kept.json';
  const entries = [{ date: '2026-11-16', rubric: '1.0.0', total: 40 }];
  const run = new Map([
    ...candidate,
    [path, JSON.stringify({ schemaVersion: 2, id: 'gh.acme.skills.kept', kind: 'skill', entries })],
  ]);
  const options = {
    excluded: new Set<string>(),
    license,
    corrections: [{ kind: 'skill' as const, id: 'gh.acme.skills.kept', date: '2026-11-16', total: 40 }],
  };
  const first = publication(run, published, report, options).files;
  expect(publication(run, new Map([...published, ...first]), report, options).files.has(path)).toBe(false);
});

it('publishes audit-run.json only when changed and removes it when a run drops it', () => {
  const options = { excluded: new Set<string>(), license, corrections: [] };
  const withRun = new Map([...candidate, ['audit-run.json', '{"schemaVersion":1}\n']]);
  const added = publication(withRun, published, report, options);
  const unchanged = publication(withRun, new Map([...published, ...added.files]), report, options);
  const dropped = publication(candidate, new Map([...published, ...added.files]), report, options);
  expect([
    added.files.get('audit-run.json'),
    unchanged.files.has('audit-run.json'),
    dropped.removed.includes('audit-run.json'),
  ]).toEqual(['{"schemaVersion":1}\n', false, true]);
});
