import { Trans } from '@lingui/react/macro';
import { Anchor, List, Stack, Text, Title } from '@mantine/core';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { RepositoryLinks } from '../layout/RepositoryLinks.tsx';
import { sourceRepositories } from '../method/MethodPage.tsx';

const forms = 'https://github.com/CedarLoom/directory/issues/new?template=';

const marketplaces = ['official-marketplace', 'community-marketplace', 'anthropic-marketplaces'].flatMap(
  (source) => sourceRepositories[source] ?? [],
);
const pagesDataCollection =
  'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection';

function Sources() {
  return (
    <section aria-labelledby="sources-heading">
      <Title order={2} id="sources-heading">
        <Trans id="privacy.sourcesHeading">What the Directory reads</Trans>
      </Title>
      <Text>
        <Trans id="privacy.sourcesIntro">
          A program reads these sources once a day, and only what they make public.
        </Trans>
      </Text>
      <List>
        <List.Item>
          <Trans id="privacy.source.marketplaces">The Claude Code plugin marketplaces of these repositories:</Trans>{' '}
          <RepositoryLinks repositories={marketplaces} />.
        </List.Item>
        <List.Item>
          <Trans id="privacy.source.github">
            The <ExternalLink href="https://docs.github.com/en/graphql">GitHub API</ExternalLink>, including its{' '}
            <ExternalLink href="https://docs.github.com/en/rest/search/search">repository search</ExternalLink> by
            topic, for the files and public facts of each listed repository.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="privacy.source.mcpRegistry">
            The <ExternalLink href="https://registry.modelcontextprotocol.io/">MCP Registry</ExternalLink>.
          </Trans>
        </List.Item>
        <List.Item>
          <Trans id="privacy.source.skillsSh">
            The skill lists of <ExternalLink href="https://www.skills.sh/">skills.sh</ExternalLink>.
          </Trans>
        </List.Item>
      </List>
      <Recorded />
    </section>
  );
}

function Recorded() {
  return (
    <Text>
      <Trans id="privacy.owners">
        About an owner, the Directory records the GitHub account name, whether the account is a person or an
        organization, and the address of its GitHub avatar. It records no email address, phone number or postal address,
        and it has no page, total or ranking per owner. About an item, it records the facts its files and its repository
        publish, such as the license, stars and the date of the last push. To write the short summary on an item's page
        and its fit with CedarLoom, the collector sends the item's README, or a skill's SKILL.md, and its repository's
        description to the API of a language model provider; the{' '}
        <Anchor href={`${import.meta.env.BASE_URL}method/#summaries-heading`} underline="always">
          method page
        </Anchor>{' '}
        names the models.
      </Trans>
    </Text>
  );
}

function Objection() {
  return (
    <section aria-labelledby="objection-heading">
      <Title order={2} id="objection-heading">
        <Trans id="privacy.objectionHeading">Your right to object</Trans>
      </Title>
      <Text>
        <Trans id="privacy.objection">
          You can object to the listing of your item or repository at any time, and no reason is needed. Ask with the{' '}
          <ExternalLink href={`${forms}removal.yml`}>removal form</ExternalLink>; to have a wrong value fixed, use the{' '}
          <ExternalLink href={`${forms}correction.yml`}>correction form</ExternalLink>. Both open a public issue on
          GitHub, and every request is answered within one month.
        </Trans>
      </Text>
      <Text>
        <Trans id="privacy.removal">
          A removed item is taken out of the current published data and stays out of later runs.
        </Trans>
      </Text>
    </section>
  );
}

function Visitors() {
  return (
    <section aria-labelledby="visitors-heading">
      <Title order={2} id="visitors-heading">
        <Trans id="privacy.visitorsHeading">Visiting this site</Trans>
      </Title>
      <Text>
        <Trans id="privacy.hosting">
          GitHub Pages hosts this site and keeps its own logs of each visit, including the visitor's IP address; see{' '}
          <ExternalLink href={pagesDataCollection}>GitHub's note on data collection</ExternalLink>.
        </Trans>
      </Text>
      <Text>
        <Trans id="privacy.device">
          The site sets no cookies and runs no analytics. It reads and writes nothing on your device: the light or dark
          colors follow your system setting and are kept in memory only while a page is open.
        </Trans>
      </Text>
    </section>
  );
}

/** What the Directory reads about items and owners, how to object, and what a visit leaves behind. */
export function PrivacyPage() {
  return (
    <Stack gap="lg">
      <Title order={1}>
        <Trans id="privacy.heading">Privacy</Trans>
      </Title>
      <Sources />
      <Objection />
      <Visitors />
    </Stack>
  );
}
