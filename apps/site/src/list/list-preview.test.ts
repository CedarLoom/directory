import { expect, it } from 'vitest';
import type { Row } from '../data-types.ts';
import { listPreview } from './list-preview.ts';

function row(id: string, score: number): Row {
  const facts = { licenseClass: 'none', fit: 'overlaps', listedOfficial: false, archived: false } as const;
  return { kind: 'skill', id, name: id, ...facts, flagCount: 0, tags: [], score };
}

it('holds the counts of the list and its first 50 rows by score', () => {
  const rows = Array.from({ length: 52 }, (_, index) => row(`r${index}`, index));
  const preview = listPreview(rows, '2026-12-01T00:00:00Z', {});
  expect({ ...preview, rows: preview.rows.map(({ id }) => id) }).toEqual({
    total: 52,
    shown: 52,
    rows: Array.from({ length: 50 }, (_, index) => `r${51 - index}`),
  });
});
