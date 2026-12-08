import { expect, it } from 'vitest';
import { clusterLinksOf, egoOf, type GraphRow, itemGraph, networkOf } from './item-graph.ts';

// Two repositories, three items, one marketplace that lists an item of each.
const rows: GraphRow[] = [
  { kind: 'plugin', id: 'gh.a.tools.lint', name: 'lint', owner: 'a', repo: 'tools', tags: ['review', 'testing'] },
  { kind: 'skill', id: 'gh.a.tools.docs', name: 'docs', owner: 'a', repo: 'tools', tags: ['docs'] },
  { kind: 'plugin', id: 'gh.b.ci', name: 'ci', owner: 'b', repo: 'ci', tags: ['testing'] },
];
const listings = {
  'plugin/gh.a.tools.lint': ['gh.m.market', 'gh.a.tools'],
  'plugin/gh.b.ci': ['gh.m.market'],
};
const graph = itemGraph(rows, listings);

it('draws one edge from an item to each marketplace that lists it', () => {
  expect(graph.edges).toEqual([
    ['plugin/gh.a.tools.lint', 'marketplace/gh.m.market'],
    ['plugin/gh.a.tools.lint', 'marketplace/gh.a.tools'],
    ['plugin/gh.b.ci', 'marketplace/gh.m.market'],
  ]);
});

it('clusters the items by tag and counts the items two tags share', () => {
  expect(graph.clusters).toEqual([
    { tag: 'testing', items: ['plugin/gh.a.tools.lint', 'plugin/gh.b.ci'] },
    { tag: 'docs', items: ['skill/gh.a.tools.docs'] },
    { tag: 'review', items: ['plugin/gh.a.tools.lint'] },
  ]);
  expect(clusterLinksOf(graph.clusters)).toEqual([{ tags: ['testing', 'review'], shared: 1 }]);
});

it('reaches the other items of a shared marketplace in two hops', () => {
  expect(egoOf(graph, 'plugin/gh.b.ci', 1)).toEqual([['marketplace/gh.m.market']]);
  expect(egoOf(graph, 'plugin/gh.b.ci', 2)).toEqual([['marketplace/gh.m.market'], ['plugin/gh.a.tools.lint']]);
  expect(egoOf(graph, 'marketplace/gh.m.market', 2)).toEqual([
    ['plugin/gh.a.tools.lint', 'plugin/gh.b.ci'],
    ['marketplace/gh.a.tools'],
  ]);
});

it('filters the network of a tag by kind and groups its items by repository', () => {
  const network = networkOf(graph, 'testing', 'plugin');
  expect(network.items.map((item) => item.name)).toEqual(['lint', 'ci']);
  expect(network.marketplaces.map((marketplace) => marketplace.id)).toEqual(['gh.a.tools', 'gh.m.market']);
  expect(networkOf(graph, 'docs', 'plugin').items).toEqual([]);
});
