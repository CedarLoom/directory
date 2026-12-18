import { readMinutes } from '@directory/scoring/read-time';
import { informationLabels, safetyFlags } from '@directory/scoring/score';
import { Plural, Trans, useLingui } from '@lingui/react/macro';
import { Text, Title } from '@mantine/core';
import { Fragment } from 'react';
import { codeUse } from '../code-use.ts';
import type { CodeUse, CodingAgent, ItemRecord, PopularityFile, Rubric, SkillInstalls } from '../data-types.ts';
import { flagSeverity, severityOrder } from '../flag-severity.ts';
import { githubRepository, repositoryOfId } from '../github-repository.ts';
import { AgentChips, GlanceFact, ScoreBadge, SeverityBadge } from '../glance/GlanceValues.tsx';
import {
  categoryLabels,
  codeUseLabels,
  fitLabels,
  flagLabels,
  licenseClassOfId,
  licenseSourceLabels,
  licenseWithoutId,
  recentCommitsLabels,
  severityLabels,
  toolClassLabels,
} from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import './catalog.ts';

type FlagLine = NonNullable<Extract<ItemRecord, { kind: 'plugin' | 'skill' }>['flagLines']>[number];

const flagLines = (record: ItemRecord) => ('flagLines' in record ? (record.flagLines ?? []) : []);

/** Where a line check matched: the file and the line. */
function FlagLineAt({ file, line }: FlagLine) {
  return (
    <Text span size="sm" c="dimmed" display="block">
      <Trans id="item.flagLine">
        {file}, line {line}
      </Trans>
    </Text>
  );
}

/** Each safety flag with its severity under the rubric that scored the item, the most serious first, and where it matched. */
function Flags({ record, rubric }: { record: ItemRecord; rubric: Rubric | undefined }) {
  const { i18n } = useLingui();
  // An item without a score has no safety flags: every flag is an information label.
  const graded =
    rubric === undefined
      ? []
      : safetyFlags(record.flags, rubric)
          .map((flag) => ({ flag, severity: flagSeverity(flag, rubric) }))
          .toSorted((a, b) => severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity));
  return (
    <section aria-labelledby="flags-heading">
      <Title order={3} id="flags-heading">
        <Trans id="item.flagsHeading">Safety flags</Trans>
      </Title>
      {graded.length === 0 ? (
        <Text>
          <Trans id="item.noFlags">The collector raised no safety flag.</Trans>
        </Text>
      ) : (
        <ul className="flag-list" role="list">
          {graded.map(({ flag, severity }) => {
            const at = flagLines(record).find((found) => found.flag === flag);
            return (
              <li key={flag}>
                <SeverityBadge severity={severity}>{i18n._(severityLabels[severity])}</SeverityBadge>
                <span>
                  {i18n._(flagLabels[flag])}
                  {at !== undefined && <FlagLineAt {...at} />}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Text size="sm" c="dimmed">
        <Trans id="item.flagsNote">
          Flags point at patterns that need care. They are no audit: an item without flags is not proven safe.
        </Trans>
      </Text>
    </section>
  );
}

/** The information labels under the rubric that scored the item, which cost no points, and whether it ships evals or tests. */
function InformationLabels({ record, rubric }: { record: ItemRecord; rubric: Rubric | undefined }) {
  const { i18n } = useLingui();
  const labels = informationLabels(record.flags, rubric);
  const tests = record.signals['testsShipped'] === true || record.signals['hasEvals'] === true;
  if (labels.length === 0 && !tests) return null;
  const info = <SeverityBadge severity="info">{i18n._(severityLabels.info)}</SeverityBadge>;
  return (
    <section aria-labelledby="labels-heading">
      <Title order={3} id="labels-heading">
        <Trans id="item.labelsHeading">Information</Trans>
      </Title>
      <ul className="flag-list" role="list">
        {labels.map((flag) => {
          const at = flagLines(record).find((found) => found.flag === flag);
          return (
            <li key={flag}>
              {info}
              <span>
                {i18n._(flagLabels[flag])}
                {at !== undefined && <FlagLineAt {...at} />}
              </span>
            </li>
          );
        })}
        {tests && (
          <li>
            {info}
            <span>
              <Trans id="item.testsShipped">Ships evals or tests.</Trans>
            </span>
          </li>
        )}
      </ul>
      <Text size="sm" c="dimmed">
        <Trans id="item.labelsNote">
          What the item declares, ships or is about. A label takes no points off; a high-stakes item needs shipped tests
          or evals and no unrestricted Bash to reach the high band.
        </Trans>
      </Text>
    </section>
  );
}

/** The coding agents the item works in, by the files it ships; nothing where the record names none. */
function WorksIn({ agents }: { agents: readonly CodingAgent[] | undefined }) {
  if (agents === undefined || agents.length === 0) return null;
  return (
    <GlanceFact label={<Trans id="item.worksIn">Works in</Trans>}>
      <AgentChips agents={agents} />
      <Text size="sm" c="dimmed">
        <Trans id="item.worksInNote">
          Read from the files it ships and the catalogs that list it; an agent not named may still run it.
        </Trans>
      </Text>
    </GlanceFact>
  );
}

function MaintenanceFacts({ maintenance }: { maintenance: NonNullable<ItemRecord['maintenance']> }) {
  const { i18n } = useLingui();
  const release = maintenance.latestRelease;
  return (
    <>
      <GlanceFact label={<Trans id="item.repositoryPushed">Repository pushed</Trans>}>
        {i18n.date(maintenance.pushedAt, { dateStyle: 'medium', timeZone: 'UTC' })}
      </GlanceFact>
      {release !== undefined && (
        <GlanceFact label={<Trans id="item.release">Latest release</Trans>}>
          {`${release.tag} (${i18n.date(release.date, { dateStyle: 'medium', timeZone: 'UTC' })})`}
        </GlanceFact>
      )}
      <GlanceFact label={<Trans id="item.recentCommits">Commits in the last 90 days</Trans>}>
        {i18n._(recentCommitsLabels[maintenance.recentCommits])}
      </GlanceFact>
      {maintenance.archived && (
        <GlanceFact label={<Trans id="item.archived">Archived</Trans>}>
          <Trans id="item.yes">yes</Trans>
        </GlanceFact>
      )}
    </>
  );
}

/** The newest star count of the repository; the record holds only a pointer to it. */
function Stars({ snapshot }: { snapshot: PopularityFile['snapshots'][number] }) {
  const { i18n } = useLingui();
  const stars = i18n.number(snapshot.stars);
  const date = i18n.date(snapshot.date, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <GlanceFact label={<Trans id="item.starsLabel">Stars (repository)</Trans>}>
      <Trans id="item.starsCounted">
        {stars}, counted {date}
      </Trans>
    </GlanceFact>
  );
}

/** The owner of the repository that holds the item, and the repository. */
function RepositoryFacts({ owner, repo }: { owner: string; repo: string }) {
  return (
    <>
      <GlanceFact label={<Trans id="item.author">Author</Trans>}>{owner}</GlanceFact>
      <GlanceFact label={<Trans id="item.repository">Repository</Trans>}>
        <ExternalLink href={`https://github.com/${owner}/${repo}`}>{`${owner}/${repo}`}</ExternalLink>
      </GlanceFact>
    </>
  );
}

/** The commit the score rates, linked to the repository at that commit; nothing for a record without one. */
function RatedCommit({
  record,
  repository,
}: {
  record: ItemRecord;
  repository: { owner: string; repo: string } | undefined;
}) {
  const commit = 'ratedCommit' in record ? record.ratedCommit : undefined;
  if (commit === undefined || repository === undefined) return null;
  return (
    <GlanceFact label={<Trans id="item.ratedCommit">Rated commit</Trans>}>
      <ExternalLink href={`https://github.com/${repository.owner}/${repository.repo}/tree/${commit}`}>
        {commit.slice(0, 7)}
      </ExternalLink>
    </GlanceFact>
  );
}

/** What the code use of an item is read from. */
function CodeSource({ kind, use }: { kind: ItemRecord['kind']; use: CodeUse }) {
  if (kind === 'extension')
    return (
      <Trans id="item.codeExtension">
        Read from its manifest: its commands, actions, checks and providers are programs CedarLoom runs once you approve
        the extension; the plugins it brings are not read.
      </Trans>
    );
  if (use === 'unknown')
    return (
      <Trans id="item.codeUnknown">
        No command or HTTP hooks, executables, MCP servers, LSP or monitor commands found; the scripts of its skills are
        not read, and its commands only for piped installs.
      </Trans>
    );
  return (
    <Trans id="item.codeSource">
      Read from its scripts, hooks, executables, MCP servers, LSP and monitor commands, and piped installs in the text
      of its skills, agents and commands.
    </Trans>
  );
}

/** Whether the item runs code, with what that is read from. */
function CodeFact({ record }: { record: ItemRecord }) {
  const { i18n } = useLingui();
  const use = codeUse(record);
  return (
    <GlanceFact label={<Trans id="item.code">Code</Trans>}>
      {i18n._(codeUseLabels[use])}
      <Text size="sm" c="dimmed">
        <CodeSource kind={record.kind} use={use} />
      </Text>
    </GlanceFact>
  );
}

/** A skill's estimated reading time with what it counts; nothing for another kind or a record from before the collector counted words. */
function ReadTime({ record }: { record: ItemRecord }) {
  const { i18n } = useLingui();
  if (record.kind !== 'skill' || record.words === undefined || record.scriptLines === undefined) return null;
  const { words, scriptLines, files, allowedTools } = record;
  const minutes = readMinutes({ words, scriptLines });
  const [wordCount, fileCount, lineCount] = [
    words,
    1 + files.scripts + files.references + files.assets,
    scriptLines,
  ].map((value) => i18n.number(value));
  const tools = allowedTools.map((toolClass) => i18n._(toolClassLabels[toolClass])).join(', ');
  return (
    <GlanceFact label={<Trans id="item.readTime">Read time</Trans>}>
      <Plural id="item.readMinutes" value={minutes} one="About # minute" other="About # minutes" />
      <Text size="sm" c="dimmed">
        <Trans id="item.readSize">
          Words: {wordCount}, files: {fileCount}, script lines: {lineCount}.
        </Trans>{' '}
        {tools === '' ? (
          <Trans id="item.readNoTools">Tools requested: none.</Trans>
        ) : (
          <Trans id="item.readTools">Tools requested: {tools}.</Trans>
        )}
      </Text>
    </GlanceFact>
  );
}

/** The CedarLoom fit and why the item has it; a fit without a reason is not shown. */
function FitFact({ fit }: { fit: ItemRecord['cedarloomFit'] }) {
  const { i18n } = useLingui();
  if (fit.label === 'not-assessed' || fit.reason === undefined) return null;
  return (
    <GlanceFact label={<Trans id="item.fit">CedarLoom fit</Trans>}>
      {i18n._(fitLabels[fit.label])}
      <Text size="sm" c="dimmed">
        {fit.reason}
      </Text>
    </GlanceFact>
  );
}

function LicenseFact({ license }: { license: ItemRecord['license'] }) {
  const { i18n } = useLingui();
  const licenseSource = i18n._(licenseSourceLabels[license.source ?? 'none']);
  return (
    <GlanceFact label={<Trans id="item.license">License</Trans>}>
      {license.spdx === undefined
        ? i18n._(licenseWithoutId(license))
        : `${license.spdx} (${i18n._(licenseClassOfId(license.class))})`}
      <Text size="sm" c="dimmed">
        <Trans id="item.licenseSource">Source: {licenseSource}</Trans>
      </Text>
    </GlanceFact>
  );
}

/** A marketplace that lists the item, linked to its GitHub repository. */
function Marketplace({ id }: { id: string }) {
  const repository = repositoryOfId(id);
  if (repository === undefined) return id;
  const name = `${repository.owner}/${repository.repo}`;
  return <ExternalLink href={`https://github.com/${name}`}>{name}</ExternalLink>;
}

/** The places that list the item; a plugin's catalogs are named with their install commands instead. */
function ListedIn({ record }: { record: ItemRecord }) {
  if (record.listedIn.length === 0 || (record.kind === 'plugin' && record.installs !== undefined)) return null;
  return (
    <GlanceFact label={<Trans id="item.listedIn">Listed in</Trans>}>
      {record.listedIn.map((id, index) => (
        <Fragment key={id}>
          {index > 0 && ', '}
          <Marketplace id={id} />
        </Fragment>
      ))}
    </GlanceFact>
  );
}

interface Props {
  record: ItemRecord;
  popularity: PopularityFile | undefined;
  rubric: Rubric | undefined;
}

/** Public skills.sh install and 24h momentum figures for a skill; the all-time installs count in its score. */
function SkillInstallFacts({ stats }: { stats: SkillInstalls | undefined }) {
  const { i18n } = useLingui();
  if (stats === undefined) return null;
  return (
    <>
      {stats.installs !== undefined && (
        <GlanceFact label={<Trans id="item.installs">Installs (skills.sh)</Trans>}>
          {i18n.number(stats.installs)}
        </GlanceFact>
      )}
      {stats.installs24h !== undefined && (
        <GlanceFact label={<Trans id="item.trending24h">Trending 24h (skills.sh)</Trans>}>
          {i18n.number(stats.installs24h)}
        </GlanceFact>
      )}
      {stats.hotChange24h !== undefined && (
        <GlanceFact label={<Trans id="item.hot24h">Hot 24h (skills.sh)</Trans>}>
          {i18n.number(stats.hotChange24h, { signDisplay: 'always' })}
        </GlanceFact>
      )}
    </>
  );
}

/** The area the item serves, where the Directory's curated file names one. */
function CategoryFact({ category }: { category: ItemRecord['category'] }) {
  const { i18n } = useLingui();
  if (category === undefined) return null;
  return <GlanceFact label={<Trans id="item.category">Category</Trans>}>{i18n._(categoryLabels[category])}</GlanceFact>;
}

/** The facts beside the item page: author, repository, stars, skills.sh installs, maintenance, rated commit, a skill's read time, code, license, CedarLoom fit, score, category, flags, labels. */
export function ItemFacts({ record, popularity, rubric }: Props) {
  const repository = githubRepository(record.links.source);
  const stars = popularity?.snapshots.at(-1);
  const stats = import.meta.env.SKILL_INSTALLS[`${record.kind}/${record.id}`];
  return (
    <aside className="item-facts" aria-labelledby="facts-heading">
      <Title order={2} size="h3" id="facts-heading">
        <Trans id="item.factsHeading">Facts</Trans>
      </Title>
      <dl className="facts-list">
        {repository !== undefined && <RepositoryFacts {...repository} />}
        {stars !== undefined && <Stars snapshot={stars} />}
        <SkillInstallFacts stats={stats} />
        {record.maintenance !== undefined && <MaintenanceFacts maintenance={record.maintenance} />}
        <RatedCommit record={record} repository={repository} />
        <ReadTime record={record} />
        <CodeFact record={record} />
        <LicenseFact license={record.license} />
        <FitFact fit={record.cedarloomFit} />
        {record.score !== undefined && (
          <GlanceFact label={<Trans id="item.score">Score</Trans>}>
            <ScoreBadge score={record.score.total} />
          </GlanceFact>
        )}
        <ListedIn record={record} />
        <CategoryFact category={record.category} />
        {record.tags.length > 0 && (
          <GlanceFact label={<Trans id="item.tags">Tags</Trans>}>{record.tags.join(', ')}</GlanceFact>
        )}
        <WorksIn agents={record.agents} />
      </dl>
      <Flags record={record} rubric={rubric} />
      <InformationLabels record={record} rubric={rubric} />
    </aside>
  );
}
