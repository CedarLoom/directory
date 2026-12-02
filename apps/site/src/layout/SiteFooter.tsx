import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Container, Group, Text } from '@mantine/core';
import { runMeta } from '../meta-data.ts';

/** The data date, the independence statement and the links to the other CedarLoom sites on every page. */
export function SiteFooter() {
  const { i18n, t } = useLingui();
  const runDate = i18n.date(runMeta.runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <footer className="site-footer">
      <Container size="xl" py="lg">
        <Text size="sm" c="dimmed">
          <Trans id="footer.run">Data collected on {runDate}.</Trans>{' '}
          <Trans id="footer.affiliation">
            The CedarLoom Directory is not affiliated with or endorsed by Anthropic.
          </Trans>
        </Text>
        <Group component="nav" aria-label={t({ id: 'footer.more', message: 'More from CedarLoom' })} gap="md">
          <Text size="sm" fw={600}>
            <Trans id="footer.more">More from CedarLoom</Trans>
          </Text>
          <Anchor href="https://cedarloom.github.io/cedarloom/" size="sm">
            <Trans id="footer.plugins">Plugins</Trans>
          </Anchor>
          <Anchor href="https://cedarloom.github.io/app/" size="sm">
            <Trans id="footer.app">App</Trans>
          </Anchor>
        </Group>
      </Container>
    </footer>
  );
}
