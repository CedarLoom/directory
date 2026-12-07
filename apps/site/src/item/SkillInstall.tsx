import { Trans, useLingui } from '@lingui/react/macro';
import { Code, Stack, Text } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';

type CopyFrom = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['copyFrom']>;

// The agent names of the skills CLI: https://github.com/vercel-labs/skills/blob/main/docs/agents.md
const agents = [
  { name: 'Claude Code', agent: 'claude-code' },
  { name: 'Gemini (Antigravity CLI)', agent: 'antigravity-cli' },
  { name: 'ChatGPT (Codex)', agent: 'codex' },
] as const;

/** The skills CLI command for each agent, then the skill folder at the commit the collector read to copy by hand. */
export function SkillInstall({ name, copyFrom: { repository, path, commit } }: { name: string; copyFrom: CopyFrom }) {
  const { t } = useLingui();
  const folder = `https://github.com/${repository}/tree/${commit}${path === '' ? '' : `/${path}`}`;
  const short = commit.slice(0, 7);
  const global = <Code>-g</Code>;
  const user = <Code>{`~/.claude/skills/${name}/`}</Code>;
  const project = <Code>{`.claude/skills/${name}/`}</Code>;
  return (
    <InstallSection
      note={
        <Trans id="item.skillInstallNote">
          Each command installs the skill for one agent in the current project, with the skills CLI and Node.js. Add{' '}
          {global} to install it for every project.
        </Trans>
      }
    >
      <Stack gap="md" mt="xs">
        {agents.map(({ name: agentName, agent }) => (
          <Stack key={agent} gap={4}>
            <Text fw={600}>{agentName}</Text>
            <CopyableCode
              code={`npx skills add ${repository} --skill ${name} -a ${agent}`}
              label={t({ id: 'item.skillInstallCommand', message: `Command to install ${name} for ${agentName}` })}
            />
          </Stack>
        ))}
        <Stack gap={4}>
          <Text size="sm" c="dimmed">
            <Trans id="item.skillCopyNote">
              The address below opens the skill folder at commit {short}. Copy that folder into {user} for every project
              or into {project} for one project.
            </Trans>
          </Text>
          <CopyableCode
            code={folder}
            label={t({ id: 'item.skillCopyFolder', message: `Folder of ${name} at commit ${short}` })}
          />
        </Stack>
      </Stack>
    </InstallSection>
  );
}
