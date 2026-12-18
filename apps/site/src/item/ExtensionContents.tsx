import { Trans, useLingui } from '@lingui/react/macro';
import type { ItemRecord } from '../data-types.ts';
import { extensionPointLabels } from '../labels.ts';
import { extensionPoints } from '../vocabulary.ts';
import './catalog.ts';
import { Content, ContentsTable } from './ContentsTable.tsx';

type ExtensionRecord = Extract<ItemRecord, { kind: 'extension' }>;

/** The version of an extension and how many entries it adds to each extension point of CedarLoom. */
export function ExtensionContents({ record: { version, contributions } }: { record: ExtensionRecord }) {
  const { i18n } = useLingui();
  return (
    <ContentsTable>
      {version !== undefined && <Content label={<Trans id="item.extensionVersion">Version</Trans>}>{version}</Content>}
      {extensionPoints.flatMap((point) => {
        const count = contributions[point];
        return count === undefined
          ? []
          : [
              <Content key={point} label={i18n._(extensionPointLabels[point])}>
                {i18n.number(count)}
              </Content>,
            ];
      })}
    </ContentsTable>
  );
}
