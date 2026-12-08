import { Trans } from '@lingui/react/macro';
import { Stack, Title } from '@mantine/core';
import type { ReactNode } from 'react';

/** The text alternative of a graph view, for keyboard and screen reader users. */
export function AsList({ children }: { children: ReactNode }) {
  return (
    <Stack gap="xs" className="graph-list">
      <Title order={2}>
        <Trans id="graph.asList">As a list</Trans>
      </Title>
      {children}
    </Stack>
  );
}
