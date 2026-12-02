import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ItemRecord } from '../data-types.ts';
import { kindPaths } from '../vocabulary.ts';

type Installs = NonNullable<Extract<ItemRecord, { kind: 'plugin' }>['installs']>;

const AnchorLink = createLink(Anchor);

/** Each catalog that lists a plugin, linked when it has a page, with the commands that install the plugin from it. */
export function PluginInstalls({ installs, catalogs }: { installs: Installs; catalogs: readonly string[] }) {
  const { t } = useLingui();
  return (
    <section aria-labelledby="install-heading">
      <Title order={2} id="install-heading">
        <Trans id="item.installHeading">Install</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.installNote">
          The Claude Code commands that add each catalog listing this plugin and install the plugin from it.
        </Trans>
      </Text>
      <Stack gap="md" mt="xs">
        {installs.map(({ marketplace, repository, name, plugin }) => (
          <Stack key={marketplace} gap={4}>
            <Text fw={600}>
              {catalogs.includes(marketplace) ? (
                <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths.marketplace, id: marketplace }}>
                  {name}
                </AnchorLink>
              ) : (
                name
              )}
            </Text>
            {/* Focusable, so a keyboard can scroll a line wider than the screen. */}
            <pre
              className="install-commands"
              tabIndex={0}
              aria-label={t({ id: 'item.installCommands', message: `Commands to install ${plugin} from ${name}` })}
            >
              <code>{`/plugin marketplace add ${repository}\n/plugin install ${plugin}@${name}`}</code>
            </pre>
          </Stack>
        ))}
      </Stack>
    </section>
  );
}
