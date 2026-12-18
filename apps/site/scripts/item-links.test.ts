import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import type { ItemRecord, Kind, Row } from '../src/data-types.ts';
import { writeItemLinks } from './item-links.ts';

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function row(kind: Kind, id: string, tags: string[]): Row {
  const facts = { licenseClass: 'none', fit: 'overlaps', listedOfficial: false, archived: false } as const;
  return { kind, id, name: id, ...facts, flagCount: 0, tags };
}

function record(kind: Kind, id: string, container?: string): Pick<ItemRecord, 'kind' | 'id' | 'container'> {
  return { kind, id, ...(container === undefined ? {} : { container }) };
}

it('writes the related items and plugin of each item, and removes the files of an earlier build', () => {
  const data = mkdtempSync(join(tmpdir(), 'item-links-'));
  folders.push(data);
  mkdirSync(join(data, 'v1/records/plugin'), { recursive: true });
  writeFileSync(join(data, 'v1/records/plugin/kit.json'), '{}');
  mkdirSync(join(data, 'site/items/skill'), { recursive: true });
  writeFileSync(join(data, 'site/items/skill/gone.json'), '{}');
  const rows = [row('skill', 'a', ['docs']), row('plugin', 'b', ['docs']), row('skill', 'alone', ['x'])];
  writeItemLinks(
    data,
    [...rows, row('skill', 'lost', ['y'])],
    [
      record('skill', 'a', 'kit'),
      record('plugin', 'b'),
      record('skill', 'alone', 'kit'),
      record('skill', 'lost', 'no-page'),
    ],
  );
  const read = (path: string) => JSON.parse(readFileSync(join(data, 'site/items', path), 'utf8'));
  expect([
    readdirSync(join(data, 'site/items/skill')).toSorted(),
    readdirSync(join(data, 'site/items/plugin')),
  ]).toEqual([['a.json', 'alone.json', 'lost.json'], ['b.json']]);
  expect([read('skill/a.json'), read('plugin/b.json'), read('skill/alone.json'), read('skill/lost.json')]).toEqual([
    { related: [{ kind: 'plugin', id: 'b', name: 'b' }], plugin: 'kit' },
    { related: [{ kind: 'skill', id: 'a', name: 'a' }] },
    { plugin: 'kit' },
    {},
  ]);
});
