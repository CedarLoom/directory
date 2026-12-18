import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Title } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import { extensionPointLabels } from '../labels.ts';
import { extensionPoints } from '../vocabulary.ts';
import './catalog.ts';

type ExtensionRecord = Extract<ItemRecord, { kind: 'extension' }>;

/** The version of an extension and how many entries it adds to each extension point of CedarLoom. */
export function ExtensionContents({ record: { version, contributions } }: { record: ExtensionRecord }) {
  const { i18n } = useLingui();
  return (
    <section aria-labelledby="contents-heading">
      <Title order={2} id="contents-heading">
        <Trans id="item.contentsHeading">Contents</Trans>
      </Title>
      <Table>
        <Table.Tbody>
          <Table.Tr>
            <Table.Th scope="row">
              <Trans id="item.extensionVersion">Version</Trans>
            </Table.Th>
            <Table.Td>{version}</Table.Td>
          </Table.Tr>
          {extensionPoints.flatMap((point) => {
            const count = contributions[point];
            return count === undefined
              ? []
              : [
                  <Table.Tr key={point}>
                    <Table.Th scope="row">{i18n._(extensionPointLabels[point])}</Table.Th>
                    <Table.Td>{i18n.number(count)}</Table.Td>
                  </Table.Tr>,
                ];
          })}
        </Table.Tbody>
      </Table>
    </section>
  );
}
