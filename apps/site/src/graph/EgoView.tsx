import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, List, Stack, Text } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import { ToggleButtons } from '../layout/ToggleButtons.tsx';
import { kindPaths } from '../vocabulary.ts';
import { AsList } from './AsList.tsx';
import { GraphLink } from './GraphLink.tsx';
import type { GraphSearch } from './graph-search.ts';
import { egoOf, type GraphNode, type ItemGraph } from './item-graph.ts';
import { type DrawnEdge, type DrawnNode, RadialGraph } from './RadialGraph.tsx';
import { useDrawnNode } from './use-drawn-node.ts';

const AnchorLink = createLink(Anchor);

interface Props {
  graph: ItemGraph;
  search: GraphSearch;
  onSearchChange: (patch: Partial<GraphSearch>) => void;
}

/** The selected item or marketplace in the middle and the nodes one or two hops from it on rings around it. */
export function EgoView({ graph, search, onSearchChange }: Props) {
  const { t } = useLingui();
  const drawn = useDrawnNode();
  const center = graph.nodes.get(search.node);
  if (center === undefined)
    return (
      <Text>
        <Trans id="graph.noNode">
          Select an item or a marketplace in the network or the matrix to see what it connects to.
        </Trans>
      </Text>
    );
  const rings = egoOf(graph, center.key, search.hops);
  const ringNodes = rings.map((ring) =>
    ring.flatMap((key) => {
      const node = graph.nodes.get(key);
      return node === undefined ? [] : [drawn(node, { node: key })];
    }),
  );
  const centerNode = drawn(center, center.type === 'item' ? { kind: center.kind, id: center.id } : undefined);
  const hopLabels = [
    t({ id: 'graph.oneHop', message: 'One hop' }),
    t({ id: 'graph.twoHops', message: 'Two hops' }),
  ] as const;
  return (
    <>
      <ToggleButtons
        label={t({ id: 'graph.depth', message: 'Depth' })}
        options={[
          { value: 1, label: hopLabels[0] },
          { value: 2, label: hopLabels[1] },
        ]}
        value={search.hops}
        onSelect={(hops) => onSearchChange({ hops })}
      />
      <Text size="sm" c="dimmed">
        <Trans id="graph.egoNote">
          The selected node in the middle, its neighbors on the rings around it. Select a neighbor to move to it; the
          middle item opens its page.
        </Trans>
      </Text>
      <RadialGraph
        label={t({ id: 'graph.egoLabel', message: `Neighbors of ${centerNode.label}` })}
        rings={[[centerNode], ...ringNodes]}
        edges={egoEdges(graph, center.key, rings)}
      />
      <EgoList center={center} centerNode={centerNode} rings={ringNodes} hopLabels={hopLabels} />
    </>
  );
}

/** A line from the center to each node of the first ring, and from there to each of its neighbors on the second. */
function egoEdges(graph: ItemGraph, center: string, [first = [], second = []]: readonly (readonly string[])[]) {
  const inFirst = new Set(first);
  const edges: DrawnEdge[] = first.map((key) => ({ from: center, to: key, width: 1 }));
  for (const key of second)
    for (const near of graph.neighbors.get(key) ?? [])
      if (inFirst.has(near)) edges.push({ from: near, to: key, width: 1 });
  return edges;
}

function EgoList({
  center,
  centerNode,
  rings,
  hopLabels,
}: {
  center: GraphNode;
  centerNode: DrawnNode;
  rings: readonly (readonly DrawnNode[])[];
  hopLabels: readonly string[];
}) {
  return (
    <AsList>
      <Text>
        {center.type === 'item' ? (
          <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[center.kind], id: center.id }}>
            {centerNode.name}
          </AnchorLink>
        ) : (
          centerNode.name
        )}
      </Text>
      {rings.map((ring, index) => (
        <Stack key={hopLabels[index]} gap={0}>
          <Text fw={600}>{hopLabels[index]}</Text>
          {ring.length === 0 ? (
            <Text>
              <Trans id="graph.noNeighbors">None</Trans>
            </Text>
          ) : (
            <List>
              {ring.map((node) => (
                <List.Item key={node.key}>
                  <GraphLink to={{ node: node.key }}>{node.name}</GraphLink>
                </List.Item>
              ))}
            </List>
          )}
        </Stack>
      ))}
    </AsList>
  );
}
