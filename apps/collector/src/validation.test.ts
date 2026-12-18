import { fileURLToPath } from 'node:url';
import { indexFile, semver } from '@directory/contracts';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { indexSlices } from './data-files.ts';
import { readDataFolder } from './data-folder.ts';
import { readRubricFiles } from './rubric-files.ts';
import { checkRun, type RunFiles } from './validation.ts';

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));
// The site's fixture data: 10 items of each kind it lists, each with its record, history and popularity file.
const published = await readDataFolder(folder('../../site/fixtures/data/v1'));
const publishedIndex = published.get('index.json');
const { rubrics, lock } = await readRubricFiles(folder('../../../rubrics'));

/** The published files as a run that changed nothing produces them, without meta.json, with `changes` applied. */
function candidate(changes: Record<string, string> = {}) {
  const files = new Map([...published].filter(([path]) => path !== 'meta.json'));
  for (const [path, text] of Object.entries(changes)) files.set(path, text);
  return files;
}

const indexRows = z.looseObject({ items: z.array(z.looseObject({ kind: z.string(), id: z.string() })) });
const fixtureIndex = indexRows.parse(JSON.parse(publishedIndex ?? ''));

/** The fixture items of each kind as the run report counts them. */
const fixtureCounts = { marketplace: 3, plugin: 3, skill: 4, extension: 1 };

/** The check of a run of these files, with the fixture counts in its report unless `reportedItems` is given. */
const check = (files: Partial<RunFiles> = {}) =>
  checkRun({
    candidate: candidate(),
    reportedItems: fixtureCounts,
    publishedIndex,
    allowRemovals: new Set(),
    rubrics,
    lock,
    ...files,
  });

const refusals = (files: Partial<RunFiles> = {}) => check(files).refused;

/** `index.json` with these items and its slices. */
function indexWith(items: unknown[]): Map<string, string> {
  const index = { ...fixtureIndex, items };
  return new Map([...indexSlices(indexFile.parse(index)), ['index.json', JSON.stringify(index)]]);
}

/** The index without the items at the given positions, and its slices. */
function indexWithout(positions: readonly number[]) {
  return Object.fromEntries(indexWith(fixtureIndex.items.filter((_, position) => !positions.includes(position))));
}

/** A run with this many copies of the first fixture skill and of the first fixture marketplace, each under its own id. */
function copies(skills: number, marketplaces: number) {
  const files = new Map<string, string>();
  const items = [...copiesOf(0, marketplaces, files), ...copiesOf(6, skills, files)];
  return new Map([...files, ...indexWith(items)]);
}

function copiesOf(position: number, count: number, files: Map<string, string>) {
  const row = fixtureIndex.items[position];
  if (row === undefined) throw new Error(`no fixture item at ${position}`);
  const record = z.looseObject({}).parse(JSON.parse(published.get(`records/${row.kind}/${row.id}.json`) ?? ''));
  return Array.from({ length: count }, (_, copy) => {
    const id = `${row.id}-${copy}`;
    files.set(`records/${row.kind}/${id}.json`, JSON.stringify({ ...record, id }));
    return { ...row, id };
  });
}

const skillPath = 'records/skill/gh.example-org.skills.pdf-forms.json';

it('accepts a run that produced the published files', () => expect(refusals()).toEqual([]));

// The published index of a run that still listed MCP servers, a kind the Directory no longer writes records of.
const servers = ['io.github.example-org.weather', 'io.github.acme-labs.issue-tracker', 'io.github.db-folks.postgres'];
const noMcpServers = {
  publishedIndex: JSON.stringify({
    ...fixtureIndex,
    items: [...fixtureIndex.items, ...servers.map((id) => ({ id, kind: 'mcp-server' }))],
  }),
};

it('refuses a run in which every published MCP server vanished', () =>
  expect(refusals(noMcpServers)).toEqual(['index.json: all 3 published mcp-server items vanished']));

it('accepts the removal of every published MCP server when the removals of that kind are allowed', () =>
  expect(check({ ...noMcpServers, allowRemovals: new Set(['mcp-server']) })).toEqual({
    refused: [],
    accepted: ['index.json: all 3 published mcp-server items vanished'],
  }));

it('accepts a run in which one of the 4 published skills vanished, 25 percent but within the floor', () =>
  expect(refusals({ candidate: candidate(indexWithout([6])), reportedItems: { ...fixtureCounts, skill: 3 } })).toEqual(
    [],
  ));

it('refuses the vanished items of a kind whose removals are not allowed', () =>
  expect(refusals({ ...noMcpServers, allowRemovals: new Set(['skill']) })).toEqual([
    'index.json: all 3 published mcp-server items vanished',
  ]));

it.each([1, 2])('refuses a run that emptied a kind of %i published skills', (count) =>
  expect(
    refusals({
      candidate: copies(0, 240),
      reportedItems: {
        ...fixtureCounts,
        marketplace: 240,
        extension: 0,
        plugin: 0,
        skill: 0,
      },
      publishedIndex: copies(count, 240).get('index.json'),
    }),
  ).toEqual([`index.json: all ${count} published skill items vanished`]),
);

// 59 of 300 items vanished, under 20 percent of all of them.
const sixtyToOne = {
  candidate: copies(1, 240),
  reportedItems: {
    ...fixtureCounts,
    marketplace: 240,
    extension: 0,
    plugin: 0,
    skill: 1,
  },
  publishedIndex: copies(60, 240).get('index.json'),
};

it('refuses a run in which a kind fell from 60 items to 1', () =>
  expect(refusals(sixtyToOne)).toEqual([
    'index.json: 59 of 60 published skill items vanished, more than 20 percent and more than 2',
  ]));

it('accepts a kind that fell from 60 items to 1 when its removals are allowed, and names the loss', () =>
  expect(check({ ...sixtyToOne, allowRemovals: new Set(['skill']) })).toEqual({
    refused: [],
    accepted: ['index.json: 59 of 60 published skill items vanished, more than 20 percent and more than 2'],
  }));

it('refuses a run report whose item counts differ from the index', () =>
  expect(refusals({ reportedItems: { ...fixtureCounts, plugin: 2, skill: 5 } })).toEqual([
    'index.json: 3 plugin items, the run report counts 2',
    'index.json: 4 skill items, the run report counts 5',
  ]));

// The published index with a key its contract does not know, as one written under another contract version holds.
const otherContractIndex = JSON.stringify({ ...fixtureIndex, generator: 'collect' });

it('reads only kind and id from the published index, so another contract still counts its items', () =>
  expect(refusals({ publishedIndex: otherContractIndex })).toEqual([]));

it('refuses a candidate index against its contract with a refusal, not an error', () =>
  expect(refusals({ candidate: candidate({ 'index.json': otherContractIndex }) })).toEqual([
    'index.json: value unrecognized_keys',
  ]));

it('refuses a record at a path its kind and id do not name, and an index row without its record', () => {
  const files = candidate({ 'records/skill/gh.example-org.skills.pdf-form.json': published.get(skillPath) ?? '' });
  files.delete(skillPath);
  expect(refusals({ candidate: files })).toEqual([
    'records/skill/gh.example-org.skills.pdf-form.json: its kind and id belong at records/skill/gh.example-org.skills.pdf-forms.json',
    'index.json: skill/gh.example-org.skills.pdf-forms has no record',
  ]);
});

it('refuses a run that lacks a slice of the index or whose slice differs from the index rows it names', () => {
  const files = candidate({ 'tags/docs.json': published.get('tags/review.json') ?? '' });
  files.delete('kinds/plugin.json');
  expect(refusals({ candidate: files })).toEqual([
    'kinds/plugin.json: missing',
    'tags/docs.json: differs from the rows of index.json it names',
  ]);
});

it('refuses a file above its size cap', () => {
  const snapshots = Array.from({ length: 2000 }, (_, index) => ({ date: '2026-11-16', stars: index }));
  const path = 'popularity/gh.example-org.terse.json';
  const text = JSON.stringify({ schemaVersion: 1, id: 'gh.example-org.terse', snapshots }, null, 2);
  expect(refusals({ candidate: candidate({ [path]: text }) })).toEqual([
    'popularity/gh.example-org.terse.json: 120967 bytes, over the cap of 65536',
  ]);
});

const historyWith = (count: number) =>
  JSON.stringify(
    {
      schemaVersion: 2,
      id: 'gh.example-org.skills.pdf-forms',
      kind: 'skill',
      entries: Array.from({ length: count }, () => ({ date: '2026-11-16', rubric: '1.0.0', total: 80 })),
    },
    null,
    2,
  );

it('accepts a score history over 64 KB and refuses one above its own size cap', () => {
  const path = 'history/skill/gh.example-org.skills.pdf-forms.json';
  const longHistory = historyWith(1000);
  const oversizedHistory = historyWith(13_000);
  expect({
    overRecordCap: Buffer.byteLength(longHistory) > 65_536,
    longRefusals: refusals({ candidate: candidate({ [path]: longHistory }) }),
    oversizedRefusals: refusals({ candidate: candidate({ [path]: oversizedHistory }) }),
  }).toEqual({
    overRecordCap: true,
    longRefusals: [],
    oversizedRefusals: ['history/skill/gh.example-org.skills.pdf-forms.json: 1092105 bytes, over the cap of 1048576'],
  });
});

it('refuses a run when a rubric file is not in the lock', () => {
  const hook = z.looseObject({ version: semver }).parse(rubrics['hook/1.0.0.json']);
  const unlocked = { ...hook, version: '99.0.0' };
  expect(refusals({ rubrics: { ...rubrics, 'hook/99.0.0.json': unlocked } })).toEqual([
    'rubrics/hook/99.0.0.json is not in the lock',
  ]);
});

it('refuses meta.json in a run and a record with a free-text field', () =>
  expect(
    refusals({
      candidate: candidate({
        'meta.json': published.get('meta.json') ?? '',
        [skillPath]: JSON.stringify({ ...JSON.parse(published.get(skillPath) ?? ''), description: 'Fills forms.' }),
      }),
    }),
  ).toEqual([
    'records/skill/gh.example-org.skills.pdf-forms.json: value unrecognized_keys',
    'meta.json: written by publish, never by a run',
  ]));

it('refuses a record of a kind the Directory no longer writes records of', () =>
  expect(refusals({ candidate: candidate({ 'records/mcp-server/io.github.example-org.weather.json': '{}' }) })).toEqual(
    ['records/mcp-server/io.github.example-org.weather.json: not a file of the data layout'],
  ));

it('refuses an audit-run.json that breaks its contract', () =>
  expect(refusals({ candidate: candidate({ 'audit-run.json': '{"schemaVersion":1}' }) })).toEqual([
    'audit-run.json: api invalid_value, rubrics invalid_type, startedAt invalid_type, endedAt invalid_type, wallSeconds invalid_type, items invalid_type, requests invalid_type, tokens invalid_type, costUsd invalid_type, standardCostUsd invalid_type, pricesAsOf invalid_type',
  ]));
