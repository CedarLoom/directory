import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import type { ItemRecord } from '../data-types.ts';
import { kindPluralLabels, toolClassLabels } from '../labels.ts';
import './catalog.ts';

type PluginRecord = Extract<ItemRecord, { kind: 'plugin' }>;

function Content({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Table.Tr>
      <Table.Th scope="row">{label}</Table.Th>
      <Table.Td>{children}</Table.Td>
    </Table.Tr>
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

/** The tool classes the plugin's skills and agents name. */
function RequestedTools({ tools }: { tools: NonNullable<PluginRecord['requestedTools']> }) {
  const { i18n } = useLingui();
  const classes = tools.toolClasses.map((toolClass) => i18n._(toolClassLabels[toolClass])).join(', ');
  return (
    <Content label={<Trans id="item.requestedTools">Tools its skills and agents name</Trans>}>
      {classes === '' ? <Trans id="item.noToolsNamed">none</Trans> : classes}
      {tools.agentInheritsAllTools && (
        <Text size="sm" c="dimmed">
          <Trans id="item.agentInheritsAllTools">
            An agent names no tools, so it can use every tool of the session.
          </Trans>
        </Text>
      )}
    </Content>
  );
}

/** The Claude Code versions and the optional plugins the plugin's manifest states. */
function ManifestRows({ engineRange, optionalDependencies }: PluginRecord) {
  return (
    <>
      {engineRange !== undefined && (
        <Content label={<Trans id="item.engineRange">Claude Code versions</Trans>}>{engineRange}</Content>
      )}
      {optionalDependencies !== undefined && (
        <Content label={<Trans id="item.optionalDependencies">Optional plugins</Trans>}>
          {optionalDependencies.join(', ')}
        </Content>
      )}
    </>
  );
}

const statesManifestFacts = ({ engineRange, optionalDependencies }: PluginRecord): boolean =>
  engineRange !== undefined || optionalDependencies !== undefined;

/**
 * The skills, agents, commands and MCP servers a plugin holds, by name, the tools its skills and agents name, and the
 * Claude Code versions and optional plugins its manifest states.
 */
export function PluginContents({ record }: { record: PluginRecord }) {
  const { i18n } = useLingui();
  const { components, componentNames, requestedTools } = record;
  const servers = Object.values(components.mcpServersByTransport).reduce((sum, count) => sum + count, 0);
  const rows = [
    { key: 'skills', label: i18n._(kindPluralLabels.skill), names: componentNames?.skills, count: components.skills },
    {
      key: 'agents',
      label: <Trans id="item.agents">Agents</Trans>,
      names: componentNames?.agents,
      count: components.agents,
    },
    {
      key: 'commands',
      label: <Trans id="item.commands">Commands</Trans>,
      names: componentNames?.commands,
      count: components.commands,
    },
    {
      key: 'mcpServers',
      label: <Trans id="item.mcpServers">MCP servers</Trans>,
      names: componentNames?.mcpServers,
      count: servers,
    },
  ].filter(({ count }) => count > 0);
  const namesTools = requestedTools !== undefined && components.skills + components.agents > 0;
  if (rows.length === 0 && !namesTools && !statesManifestFacts(record)) return null;
  return (
    <section aria-labelledby="contents-heading">
      <Title order={2} id="contents-heading">
        <Trans id="item.contentsHeading">Contents</Trans>
      </Title>
      <Table>
        <Table.Tbody>
          {rows.map(({ key, label, names, count }) => (
            <Content key={key} label={label}>
              <Names names={names} count={count} />
            </Content>
          ))}
          {namesTools && <RequestedTools tools={requestedTools} />}
          <ManifestRows {...record} />
        </Table.Tbody>
      </Table>
    </section>
  );
}
