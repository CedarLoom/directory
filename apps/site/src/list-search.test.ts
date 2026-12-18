import { expect, it } from 'vitest';
import { kindFilters, kindSort, kindSortIds, type ListFilters } from './list-search.ts';

const filters: ListFilters = {
  q: '',
  board: 'all',
  tag: '',
  category: [],
  agent: ['codex'],
  license: [],
  maintenance: [],
  code: [],
  scoreMin: 40,
  scoreMax: 90,
  starsMin: 5,
  starsMax: undefined,
  gainMin: undefined,
  noFlags: false,
  official: false,
  makers: false,
};

it('the extension list offers no score sort, score bounds or agent choices', () => {
  expect({ sorts: kindSortIds('extension'), filters: kindFilters(filters, 'extension') }).toEqual({
    sorts: [
      'name',
      'repository',
      'kind',
      'licenseClass',
      'pushedAt',
      'listedOfficial',
      'flagCount',
      'stars',
      'starsGained30d',
    ],
    filters: {
      q: '',
      board: 'all',
      tag: '',
      category: [],
      agent: [],
      license: [],
      maintenance: [],
      code: [],
      scoreMin: undefined,
      scoreMax: undefined,
      starsMin: 5,
      starsMax: undefined,
      gainMin: undefined,
      noFlags: false,
      official: false,
      makers: false,
    },
  });
  expect(kindSortIds('plugin')).toContain('score');
  expect(kindFilters(filters, 'plugin')).toMatchObject({ agent: ['codex'], scoreMin: 40, scoreMax: 90 });
});

it('a sort the list does not offer falls back to name on extensions and to score elsewhere', () => {
  expect([
    kindSort('score.desc', 'extension'),
    kindSort('installs.desc', 'extension'),
    kindSort('stars.asc', 'extension'),
  ]).toEqual(['name.asc', 'name.asc', 'stars.asc']);
  expect([kindSort('installs.desc', 'plugin'), kindSort('installs.desc', 'skill')]).toEqual([
    'score.desc',
    'installs.desc',
  ]);
});
