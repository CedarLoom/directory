import { Trans, useLingui } from '@lingui/react/macro';
import { List, Text } from '@mantine/core';
import { Fragment } from 'react';
import { kindLabels } from '../labels.ts';
import { AsList } from './AsList.tsx';
import { GraphLink } from './GraphLink.tsx';
import type { Network } from './item-graph.ts';
import { RadialGraph } from './RadialGraph.tsx';
import { useDrawnNode } from './use-drawn-node.ts';

/** The marketplaces in the middle and the items of the tag around them, with a line for each listing. */
export function NetworkView({ network }: { network: Network }) {
  const { t } = useLingui();
  const drawn = useDrawnNode();
  if (network.items.length === 0)
    return (
      <Text>
        <Trans id="graph.noItems">No item has this tag and kind.</Trans>
      </Text>
    );
  return (
    <>
      <Text size="sm" c="dimmed">
        <Trans id="graph.networkNote">
          Marketplaces as squares in the middle, items as circles around them. Select a node to see its neighbors.
        </Trans>
      </Text>
      <RadialGraph
        label={t({ id: 'graph.networkLabel', message: 'Network of the tag' })}
        rings={[
          network.marketplaces.map((node) => drawn(node, { view: 'ego', node: node.key })),
          network.items.map((node) => drawn(node, { view: 'ego', node: node.key })),
        ]}
        edges={network.edges.map(([from, to]) => ({ from, to, width: 1 }))}
      />
    </>
  );
}

/** The text alternative of the network and the matrix: each item with the marketplaces that list it. */
export function ItemList({ network }: { network: Network }) {
  const { i18n } = useLingui();
  return (
    <AsList>
      <List>
        {network.items.map((item) => {
          const marketplaces = network.marketplaces.filter((marketplace) =>
            network.edges.some(([key, target]) => key === item.key && target === marketplace.key),
          );
          const kind = i18n._(kindLabels[item.kind]);
          return (
            <List.Item key={item.key}>
              <GraphLink to={{ view: 'ego', node: item.key }}>{item.label}</GraphLink> ({kind}):{' '}
              {marketplaces.length === 0 ? (
                <Trans id="graph.notListed">listed in no marketplace</Trans>
              ) : (
                <>
                  <Trans id="graph.listedIn">listed in</Trans>{' '}
                  {marketplaces.map((marketplace, index) => (
                    <Fragment key={marketplace.key}>
                      {index > 0 && ', '}
                      <GraphLink to={{ view: 'ego', node: marketplace.key }}>{marketplace.id}</GraphLink>
                    </Fragment>
                  ))}
                </>
              )}
            </List.Item>
          );
        })}
      </List>
    </AsList>
  );
}
