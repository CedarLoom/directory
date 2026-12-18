import { expect, it } from 'vitest';
import type { Kind, Rubric } from '../data-types.ts';
import { loadItem } from './load-item.ts';

const record = {
  kind: 'skill',
  id: 'gh.acme.tools.lint',
  popularity: [{ signal: 'stars', ref: 'gh.acme.tools' }],
  score: { total: 70, rubric: { version: '3' } },
};
const files: Record<string, unknown> = {
  'v1/records/skill/gh.acme.tools.lint.json': record,
  'v1/history/skill/gh.acme.tools.lint.json': { points: ['history'] },
  'v1/popularity/gh.acme.tools.json': { snapshots: ['stars'] },
  'site/items/skill/gh.acme.tools.lint.json': {
    related: [{ kind: 'plugin', id: 'gh.acme.tools', name: 'tools' }],
    plugin: 'gh.acme.tools',
  },
};
const read = (path: string) => Promise.resolve(files[path]);
const rubric = (kind: Kind, version: string) => Promise.resolve({ kind, version } as unknown as Rubric);

it('reads an item with its history, star snapshots, rubric, related items and plugin', async () => {
  expect(await loadItem('skill', 'gh.acme.tools.lint', read, rubric)).toEqual({
    record,
    history: { points: ['history'] },
    popularity: { snapshots: ['stars'] },
    rubric: { kind: 'skill', version: '3' },
    plugin: 'gh.acme.tools',
    related: [{ kind: 'plugin', id: 'gh.acme.tools', name: 'tools' }],
  });
});

it('reads an item the build wrote no links for with no related items or plugin', async () => {
  const unlinked = (path: string) => Promise.resolve(path.startsWith('site/') ? undefined : files[path]);
  expect(await loadItem('skill', 'gh.acme.tools.lint', unlinked, rubric)).toMatchObject({
    plugin: undefined,
    related: [],
  });
});

it('answers undefined for an id the data does not hold', async () => {
  expect(await loadItem('plugin', 'gh.acme.tools.lint', read, rubric)).toBeUndefined();
});
