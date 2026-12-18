import { expect, it } from 'vitest';
import type { Row, ScoredKind } from '../data-types.ts';
import { relatedByItem, relatedItems } from './related-items.ts';

function row(kind: ScoredKind, id: string, tags: string[], score?: number): Row {
  const facts = { licenseClass: 'none', fit: 'overlaps', listedOfficial: false, archived: false } as const;
  return { kind, id, name: id, ...facts, flagCount: 0, tags, ...(score === undefined ? {} : { score }) };
}

const item = { kind: 'skill' as const, id: 'self', tags: ['docs', 'review', 'testing'] };

const rows = [
  row('skill', 'self', item.tags, 90),
  row('plugin', 'self', ['docs'], 10),
  row('skill', 'two-low', ['docs', 'review'], 40),
  row('plugin', 'two-high', ['review', 'docs'], 80),
  row('skill', 'three', ['testing', 'docs', 'review', 'other'], 5),
  row('skill', 'repeated', ['docs', 'docs', 'docs']),
  row('plugin', 'one-unscored', ['testing']),
  row('skill', 'one-b', ['review'], 60),
  row('skill', 'one-a', ['review'], 60),
  row('skill', 'one-top', ['testing'], 99),
  row('skill', 'one-last', ['docs'], 1),
  row('skill', 'unrelated', ['other'], 100),
];

it('lists up to 8 other items by shared tags, then score, then name', () => {
  expect(relatedItems(rows, item).map(({ kind, id }) => `${kind}/${id}`)).toEqual([
    'skill/three',
    'plugin/two-high',
    'skill/two-low',
    'skill/one-top',
    'skill/one-a',
    'skill/one-b',
    'plugin/self',
    'skill/one-last',
  ]);
});

it('leaves out an item that shares no tag', () => {
  const related = relatedByItem([...rows, row('skill', 'lonely', ['nothing'])]);
  expect(related['skill/lonely']).toBeUndefined();
  expect(related['skill/unrelated']?.map(({ id }) => id)).toEqual(['three']);
});
