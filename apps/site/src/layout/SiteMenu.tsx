import { Trans, useLingui } from '@lingui/react/macro';
import { Drawer } from '@mantine/core';
import { useMounted } from '@mantine/hooks';
import { SiteNav } from './SiteNav.tsx';

/** The phone menu of the sidebar's links: a dialog that keeps the focus inside and closes on Escape. */
export function SiteMenu({ opened, onClose, navLabel }: { opened: boolean; onClose: () => void; navLabel: string }) {
  const { t } = useLingui();
  // Mantine takes the element to return the focus to when `opened` changes, not at mount: the first opening mounts closed.
  const mounted = useMounted();
  return (
    <Drawer.Root opened={opened && mounted} onClose={onClose} size="xs">
      <Drawer.Overlay />
      <Drawer.Content id="site-menu">
        <Drawer.Header>
          <Drawer.Title>
            <Trans id="nav.menu">Menu</Trans>
          </Drawer.Title>
          <Drawer.CloseButton
            className="site-nav-toggle"
            aria-label={t({ id: 'nav.closeMenu', message: 'Close menu' })}
          />
        </Drawer.Header>
        <Drawer.Body component="nav" aria-label={navLabel} className="site-nav">
          <SiteNav onNavigate={onClose} />
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  );
}
