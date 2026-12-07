import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Code, Stack, Text } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ItemRecord, Pin } from '../data-types.ts';
import { pinLabels } from '../labels.ts';
import { kindPaths } from '../vocabulary.ts';
import { CopyableCode } from './CopyableCode.tsx';
import { InstallSection } from './InstallSection.tsx';

type Installs = NonNullable<Extract<ItemRecord, { kind: 'plugin' }>['installs']>;

const AnchorLink = createLink(Anchor);

/** One catalog, linked when it has a page, with the commands that install the plugin from it in Claude Code and Codex. */
function CatalogCommands({ install, linked }: { install: Installs[number]; linked: boolean }) {
  const { t } = useLingui();
  const { marketplace, repository, name, plugin } = install;
  return (
    <Stack gap={4}>
      <Text fw={600}>
        {linked ? (
          <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths.marketplace, id: marketplace }}>
            {name}
          </AnchorLink>
        ) : (
          name
        )}
      </Text>
      <Text size="sm">Claude Code</Text>
      <CopyableCode
        code={`/plugin marketplace add ${repository}\n/plugin install ${plugin}@${name}`}
        label={t({ id: 'item.installCommands', message: `Commands to install ${plugin} from ${name}` })}
      />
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
  catalogs,
}: {
  installs: Installs;
  pin: Pin;
  /** The plugin ships a Codex manifest. */
  codex: boolean;
  catalogs: readonly string[];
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
          <CatalogCommands
            key={install.marketplace}
            install={install}
            linked={catalogs.includes(install.marketplace)}
          />
        ))}
        <OtherAgents codex={codex} />
      </Stack>
    </InstallSection>
  );
}
