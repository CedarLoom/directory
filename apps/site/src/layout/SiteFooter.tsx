import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Container, Text } from '@mantine/core';
import { runMeta } from '../meta-data.ts';
import { SponsorLink } from './SponsorLink.tsx';

/** The data date, the link to the data for agents, the independence statement and the sponsor link on every page. */
export function SiteFooter() {
  const { i18n } = useLingui();
  const runDate = i18n.date(runMeta.runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <footer className="site-footer">
      <Container size="xl" py="lg">
        <Text size="sm" c="dimmed">
          <Trans id="footer.run">Data collected on {runDate}.</Trans>{' '}
          <Anchor href={`${import.meta.env.BASE_URL}for-agents/`} underline="always">
            <Trans id="footer.agents">Data for agents</Trans>
          </Anchor>
          .{' '}
          <Trans id="footer.affiliation">
            The CedarLoom Directory is not affiliated with or endorsed by Anthropic.
          </Trans>{' '}
          <SponsorLink className="site-footer-sponsor" underline="always" />
        </Text>
      </Container>
    </footer>
  );
}
