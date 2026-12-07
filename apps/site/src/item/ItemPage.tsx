import { Trans, useLingui } from '@lingui/react/macro';
import { Group, Stack, Text, Title } from '@mantine/core';
import type { ItemRecord, Rubric } from '../data-types.ts';
import { flagSeverity, severityOrder } from '../flag-severity.ts';
import { MakersMark, SeverityBadge } from '../glance/GlanceValues.tsx';
import type { Item } from '../item-data.ts';
import { flagLabels, severityLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { newIssueUrl } from '../new-issue-url.ts';
import { GeneratedSummary } from './GeneratedSummary.tsx';
import { ItemFacts } from './ItemFacts.tsx';
import { ItemSummary } from './ItemSummary.tsx';
import { PluginInstalls } from './PluginInstalls.tsx';
import { ScoreBreakdown } from './ScoreBreakdown.tsx';
import { ScoreHistory } from './ScoreHistory.tsx';
import { SkillCopy } from './SkillCopy.tsx';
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

/** Each flag with its severity under the rubric that scored the item, the most serious first. */
function Flags({ flags, rubric }: { flags: ItemRecord['flags']; rubric: Rubric | undefined }) {
  const { i18n } = useLingui();
  const graded = flags
    .map((flag) => ({ flag, severity: flagSeverity(flag, rubric) }))
    .toSorted((a, b) => severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity));
  return (
    <section aria-labelledby="flags-heading">
      <Title order={2} id="flags-heading">
        <Trans id="item.flagsHeading">Safety flags</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.flagsNote">
          Flags point at patterns that need care. They are no audit: an item without flags is not proven safe.
        </Trans>
      </Text>
      {flags.length === 0 ? (
        <Text>
          <Trans id="item.noFlags">The collector raised no safety flag.</Trans>
        </Text>
      ) : (
        <ul className="flag-list" role="list">
          {graded.map(({ flag, severity }) => (
            <li key={flag}>
              <SeverityBadge severity={severity}>{i18n._(severityLabels[severity])}</SeverityBadge>
              <span>{i18n._(flagLabels[flag])}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// The skill name rule of Claude Code; an author's name with `/` or `..` would point the copy elsewhere.
const skillFolderName = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A plugin's catalogs with their install commands, or a skill's folder at a commit; nothing without either. */
function Install({ record, catalogs }: { record: ItemRecord; catalogs: readonly string[] }) {
  if (record.kind === 'plugin' && record.installs !== undefined)
    return <PluginInstalls installs={record.installs} pin={record.pin} catalogs={catalogs} />;
  if (record.kind === 'skill' && record.copyFrom !== undefined && skillFolderName.test(record.name))
    return <SkillCopy name={record.name} copyFrom={record.copyFrom} />;
  return null;
}

/**
 * One item: its generated summary, its facts at a glance, its flags, links, a plugin's catalogs with their install
 * commands, a skill's folder to copy, why it has its score, all facts, score breakdown and score history.
 */
export function ItemPage({ item, runAt }: { item: Item; runAt: string }) {
  const { i18n } = useLingui();
  const { record, history, popularity, rubric, catalogs } = item;
  const changedAt = i18n.date(record.changedAt, { dateStyle: 'long', timeZone: 'UTC' });
  const runDate = i18n.date(runAt, { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <Stack gap="lg">
      <Title order={1}>{record.name}</Title>
      {record.fromMakers === true && <MakersMark />}
      {record.summary !== undefined && <GeneratedSummary kind={record.kind} summary={record.summary} />}
      <ItemSummary record={record} rubric={rubric} />
      <Flags flags={record.flags} rubric={rubric} />
      <Links links={record.links} />
      <Install record={record} catalogs={catalogs} />
      {record.score !== undefined && rubric !== undefined && (
        <WhyScore record={record} score={record.score} rubric={rubric} />
      )}
      <ItemFacts record={record} popularity={popularity} />
      {record.score === undefined ? (
        <Text>
          <Trans id="item.notScored">No rubric has scored this item yet.</Trans>
        </Text>
      ) : (
        <ScoreBreakdown record={record} score={record.score} />
      )}
      {history !== undefined && history.entries.length > 0 && <ScoreHistory history={history} />}
      <Text size="sm" c="dimmed">
        <Trans id="item.dataAsOf">
          Data as of {changedAt}; last collector run {runDate}.
        </Trans>{' '}
        <ExternalLink href={newIssueUrl}>
          <Trans id="item.report">Report a problem with this entry</Trans>
        </ExternalLink>
      </Text>
    </Stack>
  );
}
