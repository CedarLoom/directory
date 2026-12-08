import { z } from 'zod';
import type { Kind } from '../data-types.ts';
import { field } from '../list-search.ts';
import { kinds } from '../vocabulary.ts';

export const graphViews = ['clusters', 'network', 'ego', 'matrix'] as const;
export type GraphView = (typeof graphViews)[number];

export const defaultGraphSearch = {
  view: 'clusters' as GraphView,
  tag: '',
  kind: '' as Kind | '',
  node: '',
  hops: 1 as 1 | 2,
};

/** The graph route's search parameters: the view, its filters and its selected node. */
export const graphSearch = z.object({
  view: field(z.enum(graphViews), defaultGraphSearch.view),
  tag: field(z.string().max(64), defaultGraphSearch.tag),
  kind: field(z.enum(['', ...kinds]), defaultGraphSearch.kind),
  node: field(z.string().max(300), defaultGraphSearch.node),
  hops: field(z.literal([1, 2]), defaultGraphSearch.hops),
});

export type GraphSearch = z.output<typeof graphSearch>;
