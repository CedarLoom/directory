import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Container, Group, Text } from '@mantine/core';
import { Fragment } from 'react';
import { runMeta } from '../meta-data.ts';
import { cedarloomSites, orcaPlugins } from './cedarloom-sites.ts';

// This site in the list of CedarLoom sites: marked as current, not linked.
const current = 'Directory';

function SiteLink({ label, href }: { label: string; href: string }) {
  return label === current ? <strong aria-current="page">{label}</strong> : <Anchor href={href}>{label}</Anchor>;
}

/** The links to the other CedarLoom sites, the data date and the independence statement on every page. */
export function SiteFooter() {
  const { i18n } = useLingui();
  const runDate = i18n.date(runMeta.runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <footer className="site-footer">
      <Container size="xl" py="lg">
        <nav aria-labelledby="footer-sites">
          <Group className="link-row" gap="md" wrap="wrap" mb="xs">
            <Text id="footer-sites" fw={600}>
              <Trans id="footer.sites">More from CedarLoom</Trans>
            </Text>
            {cedarloomSites.map((site) => (
              <SiteLink key={site.label} {...site} />
            ))}
            <span>
              <Trans id="footer.orcaPlugins">Orca plugins:</Trans>{' '}
              {orcaPlugins.map((site, i) => (
                <Fragment key={site.label}>
                  {i > 0 && ', '}
                  <SiteLink {...site} />
                </Fragment>
              ))}
            </span>
          </Group>
        </nav>
        <Text size="sm" c="dimmed">
          <Trans id="footer.run">Data collected on {runDate}.</Trans>{' '}
          <Trans id="footer.affiliation">
            The CedarLoom Directory is not affiliated with or endorsed by Anthropic.
          </Trans>
        </Text>
      </Container>
    </footer>
  );
}
