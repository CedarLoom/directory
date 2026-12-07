import { expect, it } from 'vitest';
import type { Row } from './data-types.ts';
import { sortRows } from './sort-rows.ts';

function row(id: string, name: string, stars?: number): Row {
  const facts = {
    kind: 'skill',
    licenseClass: 'none',
    fit: 'overlaps',
    listedOfficial: false,
    archived: false,
  } as const;
  return { id, name, ...facts, flagCount: 0, tags: [], ...(stars === undefined ? {} : { stars }) };
}

const rows = [row('a', 'beta', 5), row('b', 'Alpha'), row('c', 'gamma', 900)];

const ids = (sorted: Row[]) => sorted.map(({ id }) => id);

it('puts a row without the value last in both directions', () => {
  expect(ids(sortRows(rows, 'stars.desc'))).toEqual(['c', 'a', 'b']);
  expect(ids(sortRows(rows, 'stars.asc'))).toEqual(['a', 'c', 'b']);
});

it('sorts names without regard to case', () => expect(ids(sortRows(rows, 'name.asc'))).toEqual(['b', 'a', 'c']));
