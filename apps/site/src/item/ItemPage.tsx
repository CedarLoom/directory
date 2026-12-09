import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Group, List, Stack, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ItemRecord } from '../data-types.ts';
import { githubRepository } from '../github-repository.ts';
import { MakersMark } from '../glance/GlanceValues.tsx';
import type { Item } from '../item-data.ts';
import { kindLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { ownSite } from '../layout/SiteLinks.tsx';
import { newIssueUrl } from '../new-issue-url.ts';
import { kindPaths } from '../vocabulary.ts';
import { CopyableCode } from './CopyableCode.tsx';
import { GeneratedSummary } from './GeneratedSummary.tsx';
import { ItemFacts } from './ItemFacts.tsx';
import { PluginContents } from './PluginContents.tsx';
import { PluginInstalls } from './PluginInstalls.tsx';
import { RatingChanges } from './RatingChanges.tsx';
import type { RelatedItem } from './related-items.ts';
import { ScoreBreakdown } from './ScoreBreakdown.tsx';
import { ScoreHistory } from './ScoreHistory.tsx';
import { badgePath } from './score-badge.ts';
import { SkillInstall } from './SkillInstall.tsx';
import { WhyScore } from './WhyScore.tsx';

function Links({ links }: { links: ItemRecord['links'] }) {
  return (
    <Group gap="md" className="link-row">
      {links.source !== undefined && (
        <ExternalLink href={links.source}>
          <Trans id="item.source">Source</Trans>
        </ExternalLink>
      )}
      {links.install !== undefined && (
        <ExternalLink href={links.install}>
          <Trans id="item.install">Install instructions</Trans>
        </ExternalLink>
      )}
      {links.registry !== undefined && (
        <ExternalLink href={links.registry}>
          <Trans id="item.registry">MCP Registry entry</Trans>
        </ExternalLink>
      )}
    </Group>
  );
}

const AnchorLink = createLink(Anchor);

/** The items that share the most tags with this one, each linked to its page; nothing without any. */
function Related({ items }: { items: readonly RelatedItem[] }) {
  const { i18n } = useLingui();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="related-heading">
      <Title order={2} id="related-heading">
        <Trans id="item.relatedHeading">Related items</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.relatedNote">The items that share the most tags with this one, then the higher score.</Trans>
      </Text>
      <List mt="xs">
        {items.map(({ kind, id, name }) => (
          <List.Item key={`${kind}/${id}`}>
            <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[kind], id }}>
              {name}
            </AnchorLink>{' '}
            <Text span size="sm" c="dimmed">
              {i18n._(kindLabels[kind])}
            </Text>
          </List.Item>
        ))}
      </List>
    </section>
  );
}

// The skill name rule of Claude Code; an author's name with `/` or `..` would point the copy elsewhere.
const skillFolderName = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The plugin's repository and the commit it was rated at, which a catalog in that repository can be pinned to. */
function ratedSource(record: Extract<ItemRecord, { kind: 'plugin' }>) {
  const repository = githubRepository(record.links.source);
  return repository === undefined || record.ratedCommit === undefined
    ? undefined
    : { repository: `${repository.owner}/${repository.repo}`, commit: record.ratedCommit };
}

/**
 * A plugin's catalogs with their install commands or a skill's commands per agent and folder at a commit; nothing
 * without any.
 */
function Install({ item: { record, plugin } }: { item: Item }) {
  if (record.kind === 'plugin' && record.installs !== undefined)
    return (
      <PluginInstalls
        installs={record.installs}
        pin={record.pin}
        codex={record.codexSupport === true}
        rated={ratedSource(record)}
      />
    );
  if (record.kind === 'skill' && record.copyFrom !== undefined && skillFolderName.test(record.name))
    return <SkillInstall name={record.name} copyFrom={record.copyFrom} plugin={plugin} />;
  return null;
}

/** Why the item has its score, the score breakdown and the score history. */
function ScoreParts({ item: { record, rubric, history } }: { item: Item }) {
  return (
    <>
      {record.score !== undefined && rubric !== undefined && (
        <WhyScore record={record} score={record.score} rubric={rubric} />
      )}
      {record.score === undefined ? (
        <Text>
          <Trans id="item.notScored">No rubric has scored this item yet.</Trans>
        </Text>
      ) : (
        <ScoreBreakdown record={record} score={record.score} />
      )}
      {history !== undefined && history.entries.length > 0 && <ScoreHistory history={history} />}
    </>
  );
}

/** The Markdown that embeds the item's score badge and links it to the item page on the published site. */
function BadgeSnippet({ record }: { record: ItemRecord }) {
  const { t } = useLingui();
  const page = `${ownSite}${kindPaths[record.kind]}/${record.id}/`;
  return (
    <section aria-labelledby="badge-heading">
      <Title order={2} id="badge-heading">
        <Trans id="item.badgeHeading">Badge</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.badgeNote">
          Paste this Markdown into a README to show the score and rubric version with a link to this page.
        </Trans>
      </Text>
      <CopyableCode
        code={`[![CedarLoom Directory score](${ownSite}${badgePath(record.kind, record.id)})](${page})`}
        label={t({ id: 'item.badgeCode', message: `Markdown of the score badge of ${record.name}` })}
      />
    </section>
  );
}

/**
 * One item: its name, kind and generated summary, the facts sidebar, then its links, a plugin's install commands and
 * contents or a skill's install commands, what changed since its last rating, why it has its score, the score breakdown and history, the badge snippet and
 * its related items. On a narrow screen the sidebar follows the summary.
 */
export function ItemPage({ item, runAt }: { item: Item; runAt: string }) {
  const { i18n } = useLingui();
  const { record, popularity, rubric } = item;
  const changedAt = i18n.date(record.changedAt, { dateStyle: 'long', timeZone: 'UTC' });
  const runDate = i18n.date(runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <div className="item-page">
      <Stack gap="xs" className="item-lead">
        <Title order={1}>{record.name}</Title>
        <Text c="dimmed">{i18n._(kindLabels[record.kind])}</Text>
        {record.fromMakers === true && <MakersMark />}
        {record.summary !== undefined && <GeneratedSummary kind={record.kind} summary={record.summary} />}
      </Stack>
      <ItemFacts record={record} popularity={popularity} rubric={rubric} />
      <Stack gap="lg" className="item-main">
        <Links links={record.links} />
        <Install item={item} />
        {record.kind === 'plugin' && <PluginContents record={record} />}
        <RatingChanges record={record} history={item.history} />
        <ScoreParts item={item} />
        <BadgeSnippet record={record} />
        <Related items={item.related} />
        <Text size="sm" c="dimmed">
          <Trans id="item.dataAsOf">
            Data as of {changedAt}; last collector run {runDate}.
          </Trans>{' '}
          <ExternalLink href={newIssueUrl}>
            <Trans id="item.report">Report a problem with this entry</Trans>
          </ExternalLink>
        </Text>
      </Stack>
    </div>
  );
}
