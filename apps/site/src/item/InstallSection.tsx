import { Trans } from '@lingui/react/macro';
import { Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import './catalog.ts';

/** The Install section of an item page: its heading, a note on what installs the item, and that. */
export function InstallSection({ note, children }: { note: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby="install-heading">
      <Title order={2} id="install-heading">
        <Trans id="item.installHeading">Install</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        {note}
      </Text>
      {children}
    </section>
  );
}
