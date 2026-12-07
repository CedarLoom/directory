import { Trans, useLingui } from '@lingui/react/macro';
import { Stack, Text } from '@mantine/core';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';

/** The commands that add a catalog to Claude Code and to Codex; each plugin's page installs the plugin from it. */
export function MarketplaceInstall({ name, repository }: { name: string; repository: string }) {
  const { t } = useLingui();
  const agents = [
    { agent: 'Claude Code', code: `/plugin marketplace add ${repository}` },
    { agent: 'ChatGPT (Codex)', code: `codex plugin marketplace add ${repository}` },
  ];
  return (
    <InstallSection
      note={
        <Trans id="item.marketplaceInstallNote">
          Each command adds this catalog to one agent. The page of each plugin it lists has the command that installs
          the plugin.
        </Trans>
      }
    >
      <Stack gap="md" mt="xs">
        {agents.map(({ agent, code }) => (
          <Stack key={agent} gap={4}>
            <Text fw={600}>{agent}</Text>
            <CopyableCode
              code={code}
              label={t({ id: 'item.marketplaceInstallCommand', message: `Command to add ${name} to ${agent}` })}
            />
          </Stack>
        ))}
      </Stack>
    </InstallSection>
  );
}
