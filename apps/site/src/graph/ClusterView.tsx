import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text } from '@mantine/core';
import { AsList } from './AsList.tsx';
import { GraphLink } from './GraphLink.tsx';
import { type Cluster, type ClusterLink, clusterLinksOf, type ItemGraph } from './item-graph.ts';
import { type DrawnEdge, type DrawnNode, RadialGraph } from './RadialGraph.tsx';

// shortcut: the bubbles show the largest tags only, as tags are free GitHub topics; the network's tag filter offers every tag.
const shownClusters = 24;

/** One bubble per tag, sized by its items, and a line between two tags that share items. */
export function ClusterView({ graph }: { graph: ItemGraph }) {
  const { t } = useLingui();
  const clusters = graph.clusters.slice(0, shownClusters);
  const links = clusterLinksOf(clusters);
  const largest = clusters[0]?.items.length ?? 1;
  const mostShared = Math.max(1, ...links.map((link) => link.shared));
  const nodes: DrawnNode[] = clusters.map(({ tag, items }) => ({
    key: tag,
    label: tag,
    name: t({ id: 'graph.clusterName', message: `${tag}, items: ${items.length}` }),
    size: 6 + 18 * Math.sqrt(items.length / largest),
    marketplace: false,
    to: { view: 'network', tag, kind: '' },
  }));
  const edges: DrawnEdge[] = links.map(({ tags: [a, b], shared }) => ({
    from: a,
    to: b,
    width: 1 + (5 * shared) / mostShared,
    title: t({ id: 'graph.clusterLink', message: `${a} and ${b}, items with both: ${shared}` }),
  }));
  if (clusters.length === 0)
    return (
      <Text>
        <Trans id="graph.noTags">No listed item has a tag yet.</Trans>
      </Text>
    );
  const count = graph.clusters.length;
  return (
    <>
      <Text size="sm" c="dimmed">
        <Trans id="graph.clustersNote">
          One bubble per tag, sized by its items; a line joins two tags that share items.
        </Trans>
        {count > shownClusters && (
          <>
            {' '}
            <Trans id="graph.clustersCap">
              Shows the {shownClusters} largest of {count} tags; the network view offers every tag.
            </Trans>
          </>
        )}
      </Text>
      <RadialGraph label={t({ id: 'graph.clustersLabel', message: 'Tag clusters' })} rings={[nodes]} edges={edges} />
      <ClusterList clusters={clusters} links={links} />
    </>
  );
}

function ClusterList({ clusters, links }: { clusters: readonly Cluster[]; links: readonly ClusterLink[] }) {
  return (
    <AsList>
      <List>
        {clusters.map(({ tag, items }) => {
          const peers = links
            .filter(({ tags }) => tags.includes(tag))
            .map(({ tags: [a, b], shared }) => `${a === tag ? b : a} (${shared})`)
            .join(', ');
          const size = items.length;
          return (
            <List.Item key={tag}>
              <GraphLink to={{ view: 'network', tag, kind: '' }}>{tag}</GraphLink>:{' '}
              <Trans id="graph.clusterItems">items: {size}</Trans>
              {peers === '' ? null : (
                <>
                  . <Trans id="graph.clusterPeers">Shares items with: {peers}</Trans>
                </>
              )}
            </List.Item>
          );
        })}
      </List>
    </AsList>
  );
}
