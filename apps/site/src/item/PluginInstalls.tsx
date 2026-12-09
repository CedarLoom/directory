import { Trans, useLingui } from '@lingui/react/macro';
import { Code, Stack, Text } from '@mantine/core';
import type { ItemRecord, Pin } from '../data-types.ts';
import { pinLabels } from '../labels.ts';
import { ExternalLink } from '../layout/ExternalLink.tsx';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';

type Installs = NonNullable<Extract<ItemRecord, { kind: 'plugin' }>['installs']>;

/** The plugin's repository and the commit it was rated at. */
type Rated = { repository: string; commit: string };

/**
 * One catalog, linked to its GitHub repository, with the commands that install the plugin from it in Claude Code and
 * Codex; Claude Code adds a catalog in the plugin's own repository at the rated commit.
 */
function CatalogCommands({ install, rated }: { install: Installs[number]; rated: Rated | undefined }) {
  const { t } = useLingui();
  const { repository, name, plugin } = install;
  // GitHub matches repository names in any case.
  const commit = rated?.repository.toLowerCase() === repository.toLowerCase() ? rated.commit : undefined;
  const short = commit?.slice(0, 7);
  return (
    <Stack gap={4}>
      <Text fw={600}>
        <ExternalLink href={`https://github.com/${repository}`}>{name}</ExternalLink>
      </Text>
      <Text size="sm">Claude Code</Text>
      <CopyableCode
        code={`/plugin marketplace add ${repository}${commit === undefined ? '' : `#${commit}`}\n/plugin install ${plugin}@${name}`}
        label={t({ id: 'item.installCommands', message: `Commands to install ${plugin} from ${name}` })}
      />
      {short !== undefined && (
        <Text size="sm" c="dimmed">
          <Trans id="item.installPinned">The catalog is added at commit {short}, the one the score rates.</Trans>
        </Text>
      )}
      <Text size="sm">ChatGPT (Codex)</Text>
      <CopyableCode
        code={`codex plugin marketplace add ${repository}\ncodex plugin add ${plugin}@${name}`}
        label={t({ id: 'item.installCommandsCodex', message: `Commands to install ${plugin} from ${name} in Codex` })}
      />
    </Stack>
  );
}

/** Whether all of the plugin runs in Codex, and how Antigravity takes the plugins of Claude Code. */
function OtherAgents({ codex }: { codex: boolean }) {
  const importCommand = <Code>agy plugin import claude</Code>;
  return (
    <Text size="sm" c="dimmed">
      {!codex && (
        <>
          <Trans id="item.installCodexNote">
            The plugin ships no Codex manifest, so parts of it may not run in Codex.
          </Trans>{' '}
        </>
      )}
      <Trans id="item.installAntigravityNote">
        Gemini (Antigravity CLI) takes the plugins installed in Claude Code with {importCommand}.
      </Trans>
    </Text>
  );
}

/** Each catalog that lists a plugin with its install commands, then how other agents take the plugin. */
export function PluginInstalls({
  installs,
  pin,
  codex,
  rated,
}: {
  installs: Installs;
  pin: Pin;
  /** The plugin ships a Codex manifest. */
  codex: boolean;
  rated: Rated | undefined;
}) {
  const { i18n } = useLingui();
  return (
    <InstallSection
      note={
        <>
          <Trans id="item.installNote">
            The commands that add each catalog listing this plugin and install the plugin from it.
          </Trans>
          {/* The record keeps the pin of one entry, so it holds for the plugin only when one catalog lists it. */}
          {installs.length === 1 && ` ${i18n._(pinLabels[pin])}`}
        </>
      }
    >
      <Stack gap="md" mt="xs">
        {installs.map((install) => (
          <CatalogCommands key={install.marketplace} install={install} rated={rated} />
        ))}
        <OtherAgents codex={codex} />
      </Stack>
    </InstallSection>
  );
}
