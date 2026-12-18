import { historyFile, popularityFile, recordContracts, rubricFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import rubricJson from '../../../../rubrics/skill/2.0.0.json' with { type: 'json' };
import historyJson from '../../fixtures/data/v1/history/skill/gh.example-org.skills.sql-review.json' with {
  type: 'json',
};
import starsJson from '../../fixtures/data/v1/popularity/gh.example-org.skills.json' with { type: 'json' };
import recordJson from '../../fixtures/data/v1/records/skill/gh.example-org.skills.sql-review.json' with {
  type: 'json',
};
import type { Rubric } from '../data-types.ts';
import { type ItemFiles, loadItem } from './load-item.ts';

const id = 'gh.example-org.skills.sql-review';
const record = recordContracts.skill.parse(recordJson);
const history = historyFile.parse(historyJson);
const stars = popularityFile.parse(starsJson);
const rubric: Rubric = { ...rubricFile.parse(rubricJson), kind: 'skill' };
const related = [{ kind: 'plugin' as const, id: 'gh.example-org.plugins.code-review', name: 'code-review' }];

const files: ItemFiles = {
  record: (kind, at) => Promise.resolve(kind === 'skill' && at === id ? record : undefined),
  history: (kind, at) => Promise.resolve(kind === 'skill' && at === id ? history : undefined),
  popularity: (ref) => Promise.resolve(ref === 'gh.example-org.skills' ? stars : undefined),
  links: (kind, at) =>
    Promise.resolve(kind === 'skill' && at === id ? { related, plugin: 'gh.example-org.plugins' } : undefined),
};
const loadRubric = () => Promise.resolve(rubric);

it('reads an item with its history, star snapshots, rubric, related items and plugin', async () => {
  expect(await loadItem('skill', id, files, loadRubric)).toEqual({
    record,
    history,
    popularity: stars,
    rubric,
    plugin: 'gh.example-org.plugins',
    related,
  });
});

it('reads an item the build wrote no links for with no related items or plugin', async () => {
  const unlinked: ItemFiles = { ...files, links: () => Promise.resolve(undefined) };
  expect(await loadItem('skill', id, unlinked, loadRubric)).toMatchObject({ plugin: undefined, related: [] });
});

it('answers undefined for an id the data does not hold, and reads no file for one outside the item ids', async () => {
  const outside: ItemFiles = { ...files, record: () => Promise.resolve(record) };
  expect([
    await loadItem('plugin', id, files, loadRubric),
    await loadItem('skill', '../../index', outside, loadRubric),
  ]).toEqual([undefined, undefined]);
});
