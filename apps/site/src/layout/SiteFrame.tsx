import { Trans, useLingui } from '@lingui/react/macro';
import { AppShell, Container, Text, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useRouterState } from '@tanstack/react-router';
import { lazy, type ReactNode, Suspense, useState } from 'react';
import { SiteFooter } from './SiteFooter.tsx';
import { SiteHeader } from './SiteHeader.tsx';
import { SiteNav } from './SiteNav.tsx';

// The menu dialog's code loads at its first opening, which keeps it out of the bundle every page loads.
const SiteMenu = lazy(() => import('./SiteMenu.tsx').then(({ SiteMenu: menu }) => ({ default: menu })));

/**
 * Every page: the shared top bar, the sidebar of the Directory's pages, a menu dialog of them on a phone, the page and
 * the footer.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  const { t } = useLingui();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [navOpened, setNavOpened] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  if (navOpened && !menuLoaded) setMenuLoaded(true);
  // A page change closes the phone menu, Back and Forward too.
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setNavOpened(false);
  }
  // The sidebar takes over from the phone menu at `sm`, so a widened window closes it.
  const { breakpoints } = useMantineTheme();
  const sidebarShown = useMediaQuery(`(min-width: ${breakpoints.sm})`);
  if (navOpened && sidebarShown) setNavOpened(false);
  const navLabel = t({ id: 'nav.label', message: 'Main' });
  const closeNav = () => setNavOpened(false);
  return (
    <AppShell
      className="site-frame"
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: true } }}
    >
      <AppShell.Header className="site-header">
        <SiteHeader navOpened={navOpened} onToggleNav={() => setNavOpened(!navOpened)} />
      </AppShell.Header>
      <AppShell.Navbar aria-label={navLabel} className="site-nav" p="sm" visibleFrom="sm">
        <SiteNav onNavigate={closeNav} />
      </AppShell.Navbar>
      {menuLoaded && (
        <Suspense>
          <SiteMenu opened={navOpened} onClose={closeNav} navLabel={navLabel} />
        </Suspense>
      )}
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
