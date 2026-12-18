import { expect, it } from 'vitest';
import { kindFilters, kindSort, kindSortIds, listSearch } from './list-search.ts';

it('the extension list offers no score sort, score bounds or agent choices', () => {
  const filters = { ...listSearch.parse({ scoreMin: 40, scoreMax: 90, agent: ['codex'], starsMin: 5 }) };
  expect({
    sorts: kindSortIds('extension'),
    filters: kindFilters(filters, 'extension'),
  }).toEqual({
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
    filters: { ...filters, scoreMin: undefined, scoreMax: undefined, agent: [] },
  });
  expect(kindSortIds('plugin')).toContain('score');
  expect(kindFilters(filters, 'plugin')).toEqual(filters);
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
