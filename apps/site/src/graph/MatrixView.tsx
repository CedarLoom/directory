import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Text, VisuallyHidden } from '@mantine/core';
import { GraphLink } from './GraphLink.tsx';
import type { Network } from './item-graph.ts';

/** Marketplaces as rows and the items they list as columns, sorted by tag. */
export function MatrixView({ network }: { network: Network }) {
  const items = network.items
    .filter((item) => network.edges.some(([key]) => key === item.key))
    .toSorted((a, b) => a.tags.join(' ').localeCompare(b.tags.join(' '), 'en') || a.name.localeCompare(b.name, 'en'));
  if (items.length === 0)
    return (
      <Text>
        <Trans id="graph.noListedItems">No item of this tag and kind is listed in a marketplace.</Trans>
      </Text>
    );
  return (
    <Table.ScrollContainer minWidth={0}>
      <Table>
        <Table.Caption>
          <Trans id="graph.matrixCaption">
            Marketplaces as rows, the items they list as columns, sorted by tag. Items no marketplace lists are left
            out.
          </Trans>
        </Table.Caption>
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col">
              <Trans id="graph.marketplace">Marketplace</Trans>
            </Table.Th>
            {items.map((item) => (
              <Table.Th key={item.key} scope="col">
                <GraphLink to={{ view: 'ego', node: item.key }}>{item.label}</GraphLink>
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <MatrixRows network={network} items={items} />
      </Table>
    </Table.ScrollContainer>
  );
}

function MatrixRows({ network, items }: { network: Network; items: Network['items'] }) {
  const { t } = useLingui();
  const listed = new Set(network.edges.map(([item, marketplace]) => `${item} ${marketplace}`));
  return (
    <Table.Tbody>
      {network.marketplaces.map((marketplace) => (
        <Table.Tr key={marketplace.key}>
          <Table.Th scope="row">
            <GraphLink to={{ view: 'ego', node: marketplace.key }}>{marketplace.id}</GraphLink>
          </Table.Th>
          {items.map((item) => (
            <Table.Td key={item.key}>
              {listed.has(`${item.key} ${marketplace.key}`) ? (
                <>
                  <span aria-hidden="true">●</span>
                  <VisuallyHidden>{t({ id: 'graph.listed', message: 'Listed' })}</VisuallyHidden>
                </>
              ) : null}
            </Table.Td>
          ))}
        </Table.Tr>
      ))}
    </Table.Tbody>
  );
}
