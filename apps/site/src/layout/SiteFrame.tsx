import { Trans, useLingui } from '@lingui/react/macro';
import { AppShell, Container, Text } from '@mantine/core';
import { useRouterState } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { SiteFooter } from './SiteFooter.tsx';
import { SiteHeader } from './SiteHeader.tsx';
import { SiteNav } from './SiteNav.tsx';

/** Every page: the shared top bar, the sidebar of the Directory's pages, the page and the footer. */
export function SiteFrame({ children }: { children: ReactNode }) {
  const { t } = useLingui();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // The phone sidebar stays open on the page it was opened on, so any page change closes it, Back and Forward too.
  const [navOpenedOn, setNavOpenedOn] = useState<string>();
  const navOpened = navOpenedOn === pathname;
  return (
    <AppShell
      className="site-frame"
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !navOpened } }}
    >
      <AppShell.Header className="site-header">
        <SiteHeader navOpened={navOpened} onToggleNav={() => setNavOpenedOn(navOpened ? undefined : pathname)} />
      </AppShell.Header>
      <AppShell.Navbar
        id="site-nav"
        aria-label={t({ id: 'nav.label', message: 'Main' })}
        className="site-nav"
        p="sm"
        data-closed={navOpened ? undefined : true}
      >
        <SiteNav onNavigate={() => setNavOpenedOn(undefined)} />
      </AppShell.Navbar>
      <AppShell.Main id="main">
        <Container size="xl" py="lg">
          {import.meta.env.VITE_FIXTURE_DATA === 'true' && (
            <Text size="sm" mb="md">
              <Trans id="nav.fixtureData">
                This site shows sample data until the Directory publishes its first collected data.
              </Trans>
            </Text>
          )}
          {children}
        </Container>
      </AppShell.Main>
      <SiteFooter />
    </AppShell>
  );
}
