import { Trans, useLingui } from '@lingui/react/macro';
import { NativeSelect, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { graphViewLabels, kindLabels } from '../labels.ts';
import { ToggleButtons } from '../layout/ToggleButtons.tsx';
import { kinds } from '../vocabulary.ts';
import { ClusterView } from './ClusterView.tsx';
import { EgoView } from './EgoView.tsx';
import { type GraphSearch, graphViews } from './graph-search.ts';
import { type ItemGraph, networkOf } from './item-graph.ts';
import { MatrixView } from './MatrixView.tsx';
import { ItemList, NetworkView } from './NetworkView.tsx';

interface Props {
  graph: ItemGraph;
  search: GraphSearch;
  onSearchChange: (patch: Partial<GraphSearch>) => void;
}

/** The listed items, the marketplaces that list them and their tag clusters, in four views with a list beside each. */
export function GraphPage({ graph, search, onSearchChange }: Props) {
  const { t, i18n } = useLingui();
  return (
    <Stack gap="md">
      <Title order={1}>
        <Trans id="graph.heading">Graph</Trans>
      </Title>
      <Text>
        <Trans id="graph.intro">
          How the listed items, the marketplaces that list them and their tags connect. Items of one repository sit side
          by side.
        </Trans>
      </Text>
      <ToggleButtons
        label={t({ id: 'graph.views', message: 'Graph views' })}
        options={graphViews.map((view) => ({ value: view, label: i18n._(graphViewLabels[view]) }))}
        value={search.view}
        onSelect={(view) => onSearchChange({ view })}
      />
      {search.view === 'clusters' && <ClusterView graph={graph} />}
      {(search.view === 'network' || search.view === 'matrix') && (
        <TagViews graph={graph} search={search} onSearchChange={onSearchChange} />
      )}
      {search.view === 'ego' && <EgoView graph={graph} search={search} onSearchChange={onSearchChange} />}
    </Stack>
  );
}

/** The network or the matrix of one tag, with its filters and its list. */
function TagViews({ graph, search, onSearchChange }: Props) {
  // Without a known tag, the views show the largest tag, as every item at once is unreadable.
  const tag = graph.clusters.some((cluster) => cluster.tag === search.tag)
    ? search.tag
    : (graph.clusters[0]?.tag ?? '');
  const network = networkOf(graph, tag, search.kind || undefined);
  return (
    <>
      <Filters
        tags={graph.clusters.map((cluster) => cluster.tag)}
        tag={tag}
        search={search}
        onSearchChange={onSearchChange}
      />
      {search.view === 'network' ? <NetworkView network={network} /> : <MatrixView network={network} />}
      {network.items.length > 0 && <ItemList network={network} />}
    </>
  );
}

function Filters({
  tags,
  tag,
  search,
  onSearchChange,
}: Omit<Props, 'graph'> & { tags: readonly string[]; tag: string }) {
  const { t, i18n } = useLingui();
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} maw="36rem">
      <NativeSelect
        label={<Trans id="graph.tag">Tag</Trans>}
        value={tag}
        data={tags.toSorted((a, b) => a.localeCompare(b, 'en'))}
        onChange={(event) => onSearchChange({ tag: event.currentTarget.value })}
      />
      <NativeSelect
        label={<Trans id="graph.kind">Kind</Trans>}
        value={search.kind}
        data={[
          { value: '', label: t({ id: 'graph.anyKind', message: 'Any kind' }) },
          ...kinds.map((kind) => ({ value: kind, label: i18n._(kindLabels[kind]) })),
        ]}
        onChange={(event) => onSearchChange({ kind: kinds.find((kind) => kind === event.currentTarget.value) ?? '' })}
      />
    </SimpleGrid>
  );
}
