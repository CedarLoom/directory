import { Anchor } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { GraphSearch } from './graph-search.ts';

const AnchorLink = createLink(Anchor);

/** A link to another view of the graph that keeps the search parameters it does not change. */
export function GraphLink({ to, children }: { to: Partial<GraphSearch>; children: ReactNode }) {
  return (
    <AnchorLink to="/graph/" search={(previous) => ({ ...previous, ...to })}>
      {children}
    </AnchorLink>
  );
}
