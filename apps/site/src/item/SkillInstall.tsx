import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Code, Stack, Text } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import { useState } from 'react';
import type { ItemRecord } from '../data-types.ts';
import { ToggleButtons } from '../layout/ToggleButtons.tsx';
import { kindPaths } from '../vocabulary.ts';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';
import './catalog.ts';

type CopyFrom = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['copyFrom']>;

const AnchorLink = createLink(Anchor);

// The agent names of the skills CLI: https://github.com/vercel-labs/skills/blob/main/docs/agents.md
const agents = [
  { name: 'Claude Code', agent: 'claude-code' },
  { name: 'Gemini (Antigravity CLI)', agent: 'antigravity-cli' },
  { name: 'ChatGPT (Codex)', agent: 'codex' },
  { name: 'OpenCode', agent: 'opencode' },
] as const;

type Agent = (typeof agents)[number]['agent'];

/** The skills CLI command that installs the skill at the rated commit, for the agent chosen above it. */
function AgentCommand({ name, repository, commit }: { name: string; repository: string; commit: string }) {
  const { t } = useLingui();
  const [chosen, setChosen] = useState<Agent>(agents[0].agent);
  return (
    <Stack gap="xs">
      <ToggleButtons
        label={t({ id: 'item.skillInstallAgent', message: 'Agent' })}
        options={agents.map(({ name: agentName, agent }) => ({ value: agent, label: agentName }))}
        value={chosen}
        onSelect={setChosen}
      />
      {agents
        .filter(({ agent }) => agent === chosen)
        .map(({ name: agentName, agent }) => (
          <CopyableCode
            key={agent}
            code={`npx skills add ${repository}@${commit} --skill ${name} -a ${agent}`}
            label={t({ id: 'item.skillInstallCommand', message: `Command to install ${name} for ${agentName}` })}
          />
        ))}
    </Stack>
  );
}

/** The skill folder at the commit the collector read, and the skills folders of Claude Code to copy it into. */
function FolderCopy({ name, copyFrom: { repository, path, commit } }: { name: string; copyFrom: CopyFrom }) {
  const { t } = useLingui();
  const folder = `https://github.com/${repository}/tree/${commit}${path === '' ? '' : `/${path}`}`;
  const short = commit.slice(0, 7);
  const user = <Code>{`~/.claude/skills/${name}/`}</Code>;
  const project = <Code>{`.claude/skills/${name}/`}</Code>;
  return (
    <Stack gap={4}>
      <Text size="sm" c="dimmed">
        <Trans id="item.skillCopyNote">
          The address below opens the skill folder at commit {short}. Copy that folder into {user} for every project or
          into {project} for one project.
        </Trans>
      </Text>
      <CopyableCode
        code={folder}
        label={t({ id: 'item.skillCopyFolder', message: `Folder of ${name} at commit ${short}` })}
      />
    </Stack>
  );
}

/**
 * The skills CLI command for the chosen agent, the plugin that holds the skill where it has a page, then the skill
 * folder at the commit the collector read to copy by hand.
 */
export function SkillInstall({
  name,
  copyFrom,
  plugin,
}: {
  name: string;
  copyFrom: CopyFrom;
  /** The id of the plugin that holds the skill. */
  plugin: string | undefined;
}) {
  const global = <Code>-g</Code>;
  return (
    <InstallSection
      note={
        <Trans id="item.skillInstallNote">
          The command installs the skill for the chosen agent in the current project, with the skills CLI and Node.js.
          Add {global} to install it for every project.
        </Trans>
      }
    >
      <Stack gap="md" mt="xs">
        <AgentCommand name={name} repository={copyFrom.repository} commit={copyFrom.commit} />
        {plugin !== undefined && (
          <Text size="sm" c="dimmed">
            <Trans id="item.skillPluginNote">
              The skill is also part of{' '}
              <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths.plugin, id: plugin }}>
                a plugin
              </AnchorLink>
              , which installs it together with the rest of the plugin.
            </Trans>
          </Text>
        )}
        <FolderCopy name={name} copyFrom={copyFrom} />
      </Stack>
    </InstallSection>
  );
}
