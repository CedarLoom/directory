import { expect, it } from 'vitest';
import type { Row } from '../src/data-types.ts';
import { skillInstalls } from './listed-records.ts';

const base = {
  name: 'alpha',
  licenseClass: 'permissive',
  fit: 'overlaps',
  listedOfficial: false,
  archived: false,
  flagCount: 0,
  tags: [],
} satisfies Omit<Extract<Row, { kind: 'plugin' }>, 'id' | 'kind'>;

it('keys skills.sh metrics by skill/<id>, skips unmatched skills, and never emits plugin keys even on shared ids', () => {
  const sharedId = 'gh.example-org.shared';
  const rows: Row[] = [
    { ...base, kind: 'skill', id: sharedId, installs: 1200, installs24h: 45, hotChange24h: 9, hotRank: 1 },
    { ...base, kind: 'plugin', id: sharedId },
    { ...base, kind: 'skill', id: 'gh.example-org.unmatched' },
  ];
  const map = skillInstalls(rows);
  expect({
    keys: Object.keys(map),
    skill: map[`skill/${sharedId}`],
    plugin: map[`plugin/${sharedId}`],
  }).toEqual({
    keys: [`skill/${sharedId}`],
    skill: { installs: 1200, installs24h: 45, hotChange24h: 9, hotRank: 1 },
    plugin: undefined,
  });
});
