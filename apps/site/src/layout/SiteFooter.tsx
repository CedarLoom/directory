import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Container, Text } from '@mantine/core';
import { runMeta } from '../meta-data.ts';

/** The data date, the independence statement and the link to the CedarLoom docs on every page. */
export function SiteFooter() {
  const { i18n } = useLingui();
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
        <div className="link-row">
          <Anchor href="https://cedarloom.github.io/cedarloom/" size="sm" underline="always">
            <Trans id="footer.docs">CedarLoom docs</Trans>
          </Anchor>
        </div>
      </Container>
    </footer>
  );
}
