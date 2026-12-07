import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { codeUse } from '../code-use.ts';
import type { ItemRecord, PopularityFile } from '../data-types.ts';
import {
  codeUseLabels,
  kindLabels,
  kindPluralLabels,
  licenseClassOfId,
  licenseSourceLabels,
  licenseWithoutId,
  recentCommitsLabels,
  toolClassLabels,
} from '../labels.ts';

type PluginRecord = Extract<ItemRecord, { kind: 'plugin' }>;

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Table.Tr>
      <Table.Th scope="row">{label}</Table.Th>
      <Table.Td>{children}</Table.Td>
    </Table.Tr>
  );
}

function MaintenanceFacts({ maintenance }: { maintenance: NonNullable<ItemRecord['maintenance']> }) {
  const { i18n } = useLingui();
  const release = maintenance.latestRelease;
  return (
    <>
      <Fact label={<Trans id="item.lastPush">Last push</Trans>}>
        {i18n.date(maintenance.pushedAt, { dateStyle: 'medium', timeZone: 'UTC' })}
      </Fact>
      <Fact label={<Trans id="item.recentCommits">Commits in the last 90 days</Trans>}>
        {i18n._(recentCommitsLabels[maintenance.recentCommits])}
      </Fact>
      <Fact label={<Trans id="item.release">Latest release</Trans>}>
        {release === undefined ? (
          <Trans id="item.noRelease">none</Trans>
        ) : (
          `${release.tag} (${i18n.date(release.date, { dateStyle: 'medium', timeZone: 'UTC' })})`
        )}
      </Fact>
      {maintenance.archived && (
        <Fact label={<Trans id="item.archived">Archived</Trans>}>
          <Trans id="item.yes">yes</Trans>
        </Fact>
      )}
    </>
  );
}

/** Up to ten names of a kind of component and how many more the plugin holds; only the count for a record without names. */
function Names({ names, count }: { names: readonly string[] | undefined; count: number }) {
  const { i18n } = useLingui();
  if (names === undefined || names.length === 0) return i18n.number(count);
  const list = names.join(', ');
  const more = count - names.length;
  return more > 0 ? (
    <Trans id="item.namesAndMore">
      {list} and {more} more
    </Trans>
  ) : (
    list
  );
}

/** The skills, agents, commands and MCP servers a plugin holds, by name, and the tools its skills and agents name. */
function PluginContents({ record }: { record: PluginRecord }) {
  const { i18n } = useLingui();
  const { components, componentNames, requestedTools } = record;
  const servers = Object.values(components.mcpServersByTransport).reduce((sum, count) => sum + count, 0);
  const rows = [
    { key: 'skills', label: i18n._(kindPluralLabels.skill), names: componentNames?.skills, count: components.skills },
    { key: 'agents', label: i18n._(kindPluralLabels.agent), names: componentNames?.agents, count: components.agents },
    {
      key: 'commands',
      label: <Trans id="item.commands">Commands</Trans>,
      names: componentNames?.commands,
      count: components.commands,
    },
    {
      key: 'mcpServers',
      label: i18n._(kindPluralLabels['mcp-server']),
      names: componentNames?.mcpServers,
      count: servers,
    },
  ];
  const classes = requestedTools?.toolClasses.map((toolClass) => i18n._(toolClassLabels[toolClass])).join(', ');
  return (
    <>
      {rows.map(
        ({ key, label, names, count }) =>
          count > 0 && (
            <Fact key={key} label={label}>
              <Names names={names} count={count} />
            </Fact>
          ),
      )}
      {requestedTools !== undefined && components.skills + components.agents > 0 && (
        <Fact label={<Trans id="item.requestedTools">Tools its skills and agents name</Trans>}>
          {classes === '' ? <Trans id="item.noToolsNamed">none</Trans> : classes}
          {requestedTools.agentInheritsAllTools && (
            <Text size="sm" c="dimmed">
              <Trans id="item.agentInheritsAllTools">
                An agent names no tools, so it can use every tool of the session.
              </Trans>
            </Text>
          )}
        </Fact>
      )}
    </>
  );
}

/** Codex support, shown only where a file proves it, with the rule it was read by. */
function CodexSupport({ kind }: { kind: 'plugin' | 'skill' }) {
  return (
    <Fact label={<Trans id="item.codex">Codex</Trans>}>
      <Trans id="item.yes">yes</Trans>
      <Text size="sm" c="dimmed">
        {kind === 'plugin' ? (
          <Trans id="item.codexPlugin">The plugin ships a Codex plugin manifest, .codex-plugin/plugin.json.</Trans>
        ) : (
          <Trans id="item.codexSkill">
            The SKILL.md frontmatter has a name and a description, the two fields Codex requires.
          </Trans>
        )}
      </Text>
    </Fact>
  );
}

/** The places that list the item; a plugin's catalogs are named with their install commands instead. */
function ListedIn({ record }: { record: ItemRecord }) {
  if (record.listedIn.length === 0 || (record.kind === 'plugin' && record.installs !== undefined)) return null;
  return <Fact label={<Trans id="item.listedIn">Listed in</Trans>}>{record.listedIn.join(', ')}</Fact>;
}

/** The newest star count of the repository; the record holds only a pointer to it. */
function Stars({ popularity }: { popularity: PopularityFile | undefined }) {
  const { i18n } = useLingui();
  const latest = popularity?.snapshots.at(-1);
  if (latest === undefined) return <Trans id="item.notMeasured">not measured</Trans>;
  const stars = i18n.number(latest.stars);
  const date = i18n.date(latest.date, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <Trans id="item.stars">
      {stars} stars on the whole repository, counted {date}
    </Trans>
  );
}

/** Whether the item runs code, with what that is read from; nothing for a catalog. */
function CodeFact({ record }: { record: ItemRecord }) {
  const { i18n } = useLingui();
  const use = codeUse(record);
  if (use === undefined) return null;
  return (
    <Fact label={<Trans id="item.code">Code</Trans>}>
      {i18n._(codeUseLabels[use])}
      <Text size="sm" c="dimmed">
        {use === 'unknown' ? (
          <Trans id="item.codeUnknown">
            No command or HTTP hooks, executables, MCP servers, LSP or monitor commands found; the scripts of its skills
            and the shell lines of its commands are not read.
          </Trans>
        ) : (
          <Trans id="item.codeSource">
            Read from its scripts, hooks, executables, MCP servers, LSP and monitor commands.
          </Trans>
        )}
      </Text>
    </Fact>
  );
}

/** Kind, code, license, popularity, maintenance and, for a plugin or skill, its contents and Codex support. */
export function ItemFacts({ record, popularity }: { record: ItemRecord; popularity: PopularityFile | undefined }) {
  const { i18n } = useLingui();
  const { spdx, source } = record.license;
  const licenseSource = i18n._(licenseSourceLabels[source ?? 'none']);
  return (
    <Table>
      <Table.Tbody>
        <Fact label={<Trans id="item.kind">Kind</Trans>}>{i18n._(kindLabels[record.kind])}</Fact>
        <CodeFact record={record} />
        <Fact label={<Trans id="item.license">License</Trans>}>
          {spdx === undefined
            ? i18n._(licenseWithoutId(record.license))
            : `${spdx} (${i18n._(licenseClassOfId(record.license.class))})`}
          <Text size="sm" c="dimmed">
            <Trans id="item.licenseSource">Source: {licenseSource}</Trans>
          </Text>
        </Fact>
        <Fact label={<Trans id="item.popularity">Popularity</Trans>}>
          <Stars popularity={popularity} />
        </Fact>
        <ListedIn record={record} />
        {record.tags.length > 0 && <Fact label={<Trans id="item.tags">Tags</Trans>}>{record.tags.join(', ')}</Fact>}
        {record.maintenance !== undefined && <MaintenanceFacts maintenance={record.maintenance} />}
        {record.kind === 'plugin' && <PluginContents record={record} />}
        {(record.kind === 'plugin' || record.kind === 'skill') && record.codexSupport === true && (
          <CodexSupport kind={record.kind} />
        )}
      </Table.Tbody>
    </Table>
  );
}
