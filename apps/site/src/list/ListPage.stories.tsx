import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { Kind } from '../data-types.ts';
import { rows } from '../index-data.ts';
import { type ListSearch, listSearch } from '../list-search.ts';
import { runMeta } from '../meta-data.ts';
import { ListPage } from './ListPage.tsx';

// The route keeps the search in the URL; a story keeps it in state.
function StatefulListPage({ initial, kind }: { initial: ListSearch; kind?: Kind }) {
  const [search, setSearch] = useState(initial);
  const items = kind === undefined ? rows : rows.filter((row) => row.kind === kind);
  return (
    <ListPage
      title={kind === 'skill' ? 'Skills' : 'Directory'}
      {...(kind === undefined ? {} : { kind })}
      rows={items}
      runAt={runMeta.runAt}
      search={search}
      onSearchChange={(patch) => setSearch((previous) => ({ ...previous, ...patch }))}
    />
  );
}

const meta = {
  component: StatefulListPage,
  args: { initial: listSearch.parse({}) },
} satisfies Meta<typeof StatefulListPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllItems: Story = {};

export const SkillsTrending: Story = {
  args: { kind: 'skill', initial: listSearch.parse({ board: 'trending', sort: 'installs24h.desc' }) },
};

export const StarRangeSortedByGain: Story = {
  args: { initial: listSearch.parse({ starsMin: 100, starsMax: 5000, gainMin: 10, sort: 'starsGained30d.desc' }) },
};

export const NoMatch: Story = { args: { initial: listSearch.parse({ q: 'no item has this name' }) } };
