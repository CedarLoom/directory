import '../styles.ts';
import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { Anchor, mantineHtmlProps, Stack, Text, Title } from '@mantine/core';
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { SiteFrame } from '../layout/SiteFrame.tsx';
import { SiteProviders } from '../layout/SiteProviders.tsx';
import { pageColors } from '../theme/theme.generated.ts';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        name: 'description',
        content: t({
          id: 'site.description',
          message: 'Claude Code skills, plugins and MCP servers, scored by an open rubric.',
        }),
      },
      { title: t({ id: 'site.title', message: 'CedarLoom Directory' }) },
    ],
    links: [
      { rel: 'icon', href: `${import.meta.env.BASE_URL}favicon.svg`, type: 'image/svg+xml' },
      {
        rel: 'alternate',
        type: 'application/atom+xml',
        href: `${import.meta.env.BASE_URL}feed.xml`,
        title: t({ id: 'site.feed', message: 'New and changed items' }),
      },
    ],
  }),
  shellComponent: Shell,
  component: Outlet,
  notFoundComponent: NotFound,
});

const colorSchemeScript =
  "document.documentElement.dataset.mantineColorScheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';";

// The router keeps scroll positions in sessionStorage; an in-memory stand-in keeps them while the page is open.
const memorySessionStorageScript = `var items = new Map();
Object.defineProperty(window, 'sessionStorage', { value: {
  getItem: function (key) { return items.has(key) ? items.get(key) : null; },
  setItem: function (key, value) { items.set(key, String(value)); },
  removeItem: function (key) { items.delete(key); }
} });`;

function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <HeadContent />
        {/* The browser bar takes the page color, as on the other CedarLoom sites. Not in head(): HeadContent keeps one meta per name. */}
        <meta name="theme-color" content={pageColors.light} media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content={pageColors.dark} media="(prefers-color-scheme: dark)" />
        {/* Mantine's ColorSchemeScript reads localStorage; this one sets the system scheme before the page paints. */}
        <script>{colorSchemeScript}</script>
        <script>{memorySessionStorageScript}</script>
      </head>
      <body>
        <SiteProviders>
          <SiteFrame>{children}</SiteFrame>
        </SiteProviders>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <Stack gap="sm">
      <Title order={1}>
        <Trans id="notFound.heading">Page not found</Trans>
      </Title>
      <Text>
        <Trans id="notFound.body">This page does not exist.</Trans>{' '}
        <Anchor href={import.meta.env.BASE_URL} underline="always">
          <Trans id="notFound.home">Go to the front page</Trans>
        </Anchor>
      </Text>
    </Stack>
  );
}
