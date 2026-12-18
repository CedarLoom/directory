import { Trans } from '@lingui/react/macro';
import { Table, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import './catalog.ts';

/** One row of an item's Contents table. */
export function Content({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Table.Tr>
      <Table.Th scope="row">{label}</Table.Th>
      <Table.Td>{children}</Table.Td>
    </Table.Tr>
  );
}

/** The Contents section of an item page, with its rows. */
export function ContentsTable({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="contents-heading">
      <Title order={2} id="contents-heading">
        <Trans id="item.contentsHeading">Contents</Trans>
      </Title>
      <Table>
        <Table.Tbody>{children}</Table.Tbody>
      </Table>
    </section>
  );
}
