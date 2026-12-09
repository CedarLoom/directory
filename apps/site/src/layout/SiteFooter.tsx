import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Container, Text } from '@mantine/core';
import { runMeta } from '../meta-data.ts';

/** The data date, the independence statement and the privacy link on every page. */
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
          </Trans>{' '}
          <Anchor href={`${import.meta.env.BASE_URL}privacy/`} underline="always">
            <Trans id="footer.privacy">Privacy</Trans>
          </Anchor>
        </Text>
      </Container>
    </footer>
  );
}
