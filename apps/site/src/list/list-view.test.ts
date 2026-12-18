import { expect, it } from 'vitest';
import type { Row } from '../data-types.ts';
import { defaultSearch } from '../list-search.ts';
import { listPreview, listView } from './list-view.ts';

function row(id: string, score: number, tags: string[]): Row {
  const facts = { licenseClass: 'none', fit: 'overlaps', listedOfficial: false, archived: false } as const;
  return { kind: 'skill', id, name: id, ...facts, flagCount: 0, tags, score };
}

const rows = Array.from({ length: 52 }, (_, index) => row(`r${index}`, index, [index < 2 ? 'rare' : 'common']));
const runAt = '2026-12-01T00:00:00Z';

it('previews the counts, tags and filter counts of the whole list with its first 50 rows by score', () => {
  const { sorted, counts, ...preview } = listPreview(rows, 'skill', runAt, {});
  expect({
    ...preview,
    sorted: sorted.map(({ id }) => id),
    licenses: [counts.license.get('none'), counts.license.get('permissive')],
  }).toEqual({
    total: 52,
    shown: 52,
    sorted: Array.from({ length: 50 }, (_, index) => `r${51 - index}`),
    tags: ['common', 'rare'],
    licenses: [52, 0],
  });
});

it('shows the rows a search keeps, in its order, with the counts of its filters', () => {
  const { sorted, counts, ...view } = listView(
    rows,
    { filters: { ...defaultSearch, tag: 'rare' }, sort: 'name.asc' },
    runAt,
    {},
  );
  expect({ ...view, sorted: sorted.map(({ id }) => id), none: counts.license.get('none') }).toEqual({
    total: 52,
    shown: 2,
    sorted: ['r0', 'r1'],
    tags: ['common', 'rare'],
    none: 2,
  });
});

/** An extension row, which has no score. */
function extension(id: string, name: string): Row {
  return {
    kind: 'extension',
    id,
    name,
    licenseClass: 'none',
    fit: 'overlaps',
    listedOfficial: false,
    archived: false,
    flagCount: 0,
    tags: [],
    category: 'code-quality',
  };
}

it('extensions sort by name in the preview, as they have no score', () => {
  const { sorted } = listPreview(
    [extension('a', 'Zeta'), extension('b', 'Alpha'), extension('c', 'Mu')],
    'extension',
    runAt,
    {},
  );
  expect(sorted.map(({ name }) => name)).toEqual(['Alpha', 'Mu', 'Zeta']);
});
