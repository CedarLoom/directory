import '../styles.ts';
import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { Anchor, ColorSchemeScript, Container, mantineHtmlProps, Stack, Text, Title } from '@mantine/core';
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { SiteFooter } from '../layout/SiteFooter.tsx';
import { SiteHeader } from '../layout/SiteHeader.tsx';
import { colorSchemeKey, SiteProviders } from '../layout/SiteProviders.tsx';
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
          message:
            'Claude Code plugins, skills, agents, hooks, MCP servers and output styles, scored by an open rubric.',
        }),
      },
      { title: t({ id: 'site.title', message: 'CedarLoom Directory' }) },
    ],
    links: [{ rel: 'icon', href: `${import.meta.env.BASE_URL}favicon.svg`, type: 'image/svg+xml' }],
  }),
  shellComponent: Shell,
  component: Outlet,
  notFoundComponent: NotFound,
});

function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <HeadContent />
        {/* The browser bar takes the page color, as on the other CedarLoom sites. Not in head(): HeadContent keeps one meta per name. */}
        <meta name="theme-color" content={pageColors.light} media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content={pageColors.dark} media="(prefers-color-scheme: dark)" />
        <ColorSchemeScript defaultColorScheme="auto" localStorageKey={colorSchemeKey} />
      </head>
      <body>
        <SiteProviders>
          <SiteHeader />
          <Container component="main" id="main" size="xl" py="lg">
            {children}
          </Container>
          <SiteFooter />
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
