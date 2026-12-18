import { expect, it } from 'vitest';
import type { Row } from '../data-types.ts';
import { listPreview } from './list-preview.ts';

function row(id: string, score: number, tags: string[]): Row {
  const facts = { licenseClass: 'none', fit: 'overlaps', listedOfficial: false, archived: false } as const;
  return { kind: 'skill', id, name: id, ...facts, flagCount: 0, tags, score };
}

it('holds the counts, tags and filter counts of the whole list and its first 50 rows by score', () => {
  const rows = Array.from({ length: 52 }, (_, index) => row(`r${index}`, index, [index < 2 ? 'rare' : 'common']));
  const { rows: first, counts, ...preview } = listPreview(rows, '2026-12-01T00:00:00Z', {});
  expect({
    ...preview,
    rows: first.map(({ id }) => id),
    licenses: [counts.license.get('none'), counts.license.get('permissive')],
  }).toEqual({
    total: 52,
    shown: 52,
    rows: Array.from({ length: 50 }, (_, index) => `r${51 - index}`),
    tags: ['common', 'rare'],
    licenses: [52, 0],
  });
});
