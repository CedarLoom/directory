import { expect, it } from 'vitest';
import type { Row, SkillInstalls } from './data-types.ts';
import { sortRows } from './sort-rows.ts';

function row(id: string, name: string, stars?: number, stats: SkillInstalls = {}): Row {
  const facts = {
    kind: 'skill',
    licenseClass: 'none',
    fit: 'overlaps',
    listedOfficial: false,
    archived: false,
  } as const;
  return { id, name, ...facts, flagCount: 0, tags: [], ...(stars === undefined ? {} : { stars }), ...stats };
}

const rows = [row('a', 'beta', 5), row('b', 'Alpha'), row('c', 'gamma', 900)];

const ids = (sorted: Row[]) => sorted.map(({ id }) => id);

it('puts a row without the value last in both directions', () => {
  expect(ids(sortRows(rows, 'stars.desc'))).toEqual(['c', 'a', 'b']);
  expect(ids(sortRows(rows, 'stars.asc'))).toEqual(['a', 'c', 'b']);
});

it('sorts names without regard to case', () => expect(ids(sortRows(rows, 'name.asc'))).toEqual(['b', 'a', 'c']));

it('sorts skills by skills.sh installs, 24h trending installs and hot rank, keeping unmatched rows last', () => {
  const skills = [
    row('plain', 'plain'),
    row('second-hot', 'second-hot', undefined, { installs: 500, installs24h: 80, hotChange24h: 19, hotRank: 2 }),
    row('first-hot', 'first-hot', undefined, { installs: 200, installs24h: 150, hotChange24h: 19, hotRank: 1 }),
  ];
  expect({
    installs: ids(sortRows(skills, 'installs.desc')),
    trending: ids(sortRows(skills, 'installs24h.desc')),
    hot: ids(sortRows(skills, 'hotRank.asc')),
  }).toEqual({
    installs: ['second-hot', 'first-hot', 'plain'],
    trending: ['first-hot', 'second-hot', 'plain'],
    hot: ['first-hot', 'second-hot', 'plain'],
  });
});
