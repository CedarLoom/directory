import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Code, Stack, Text } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ItemRecord } from '../data-types.ts';
import { kindPaths } from '../vocabulary.ts';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';

type CopyFrom = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['copyFrom']>;

const AnchorLink = createLink(Anchor);

// The agent names of the skills CLI: https://github.com/vercel-labs/skills/blob/main/docs/agents.md
const agents = [
  { name: 'Claude Code', agent: 'claude-code' },
  { name: 'Gemini (Antigravity CLI)', agent: 'antigravity-cli' },
  { name: 'ChatGPT (Codex)', agent: 'codex' },
] as const;

/** The skills CLI command that installs the skill at the rated commit for each agent. */
function AgentCommands({ name, repository, commit }: { name: string; repository: string; commit: string }) {
  const { t } = useLingui();
  return agents.map(({ name: agentName, agent }) => (
    <Stack key={agent} gap={4}>
      <Text fw={600}>{agentName}</Text>
      <CopyableCode
        code={`npx skills add ${repository}@${commit} --skill ${name} -a ${agent}`}
        label={t({ id: 'item.skillInstallCommand', message: `Command to install ${name} for ${agentName}` })}
      />
    </Stack>
  ));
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
 * The skills CLI command for each agent, the plugin that holds the skill where it has a page, then the skill folder at
 * the commit the collector read to copy by hand.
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
  const short = copyFrom.commit.slice(0, 7);
  return (
    <InstallSection
      note={
        <Trans id="item.skillInstallNote">
          Each command installs the skill at commit {short}, the one the score rates, for one agent in the current
          project, with the skills CLI and Node.js. Add {global} to install it for every project.
        </Trans>
      }
    >
      <Stack gap="md" mt="xs">
        <AgentCommands name={name} repository={copyFrom.repository} commit={copyFrom.commit} />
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
