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
  const [navOpened, setNavOpened] = useState(false);
  // A page change closes the phone sidebar, Back and Forward too.
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setNavOpened(false);
  }
  return (
    <AppShell
      className="site-frame"
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !navOpened } }}
    >
      <AppShell.Header className="site-header">
        <SiteHeader navOpened={navOpened} onToggleNav={() => setNavOpened(!navOpened)} />
      </AppShell.Header>
      <AppShell.Navbar
        id="site-nav"
        aria-label={t({ id: 'nav.label', message: 'Main' })}
        className="site-nav"
        p="sm"
        data-closed={navOpened ? undefined : true}
      >
        <SiteNav onNavigate={() => setNavOpened(false)} />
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
