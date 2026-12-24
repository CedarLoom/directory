import { Trans, useLingui } from '@lingui/react/macro';
import { AppShell, Container, Text, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useRouterState } from '@tanstack/react-router';
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { SiteFooter } from './SiteFooter.tsx';
import { SiteHeader } from './SiteHeader.tsx';
import { SiteNav } from './SiteNav.tsx';

// The menu dialog's code loads at its first opening, which keeps it out of the bundle every page loads.
const SiteMenu = lazy(() => import('./SiteMenu.tsx').then(({ SiteMenu: menu }) => ({ default: menu })));

/** The phone menu's state: open, loaded, closed by a page change or by the sidebar a widened window shows. */
function usePhoneMenu() {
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
  const [closedBySidebar, setClosedBySidebar] = useState(false);
  if (navOpened && sidebarShown) {
    setNavOpened(false);
    setClosedBySidebar(true);
  }
  // The menu button that the closed menu would return the focus to is hidden there, so the sidebar's link takes it.
  const sidebar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!closedBySidebar) return;
    const link =
      sidebar.current?.querySelector<HTMLElement>('a[aria-current="page"]') ?? sidebar.current?.querySelector('a');
    link?.focus();
  }, [closedBySidebar]);
  const toggleNav = () => {
    setNavOpened(!navOpened);
    setClosedBySidebar(false);
  };
  return { navOpened, menuLoaded, sidebar, toggleNav, closeNav: () => setNavOpened(false) };
}

/**
 * Every page: the shared top bar, the sidebar of the Directory's pages, a menu dialog of them on a phone, the page and
 * the footer.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  const { t } = useLingui();
  const { navOpened, menuLoaded, sidebar, toggleNav, closeNav } = usePhoneMenu();
  const navLabel = t({ id: 'nav.label', message: 'Main' });
  return (
    <AppShell
      className="site-frame"
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: true } }}
    >
      {/* Above the sidebar, layer 101, which would cover the open product menu. */}
      <AppShell.Header className="site-header" zIndex={102}>
        <SiteHeader navOpened={navOpened} onToggleNav={toggleNav} />
      </AppShell.Header>
      <AppShell.Navbar ref={sidebar} aria-label={navLabel} className="site-nav" p="sm" visibleFrom="sm">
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
