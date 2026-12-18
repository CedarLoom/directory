import icon from '@cedarloom/design-tokens/cedarloom-icon.svg?no-inline';
import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Burger, Group } from '@mantine/core';
import { RepoWidget } from './RepoWidget.tsx';
import { SiteLinks } from './SiteLinks.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

/**
 * The top bar every CedarLoom site shares: the menu button on a phone, the CedarLoom home link, the sites, the theme
 * toggle and the repository link.
 */
export function SiteHeader({ navOpened, onToggleNav }: { navOpened: boolean; onToggleNav: () => void }) {
  const { t } = useLingui();
  return (
    <Group h="100%" px="md" gap="md" justify="space-between" wrap="nowrap">
      <a className="skip-link" href="#main">
        <Trans id="nav.skip">Skip to content</Trans>
      </a>
      <Group gap="md" wrap="nowrap">
        <Burger
          opened={navOpened}
          onClick={onToggleNav}
          hiddenFrom="sm"
          className="site-nav-toggle"
          aria-label={t({ id: 'nav.menu', message: 'Menu' })}
          aria-expanded={navOpened}
          aria-haspopup="dialog"
          aria-controls={navOpened ? 'site-menu' : undefined}
        />
        <Anchor href="https://cedarloom.github.io/" className="site-brand">
          <img src={icon} alt="" width={32} height={32} />
          <Trans id="nav.brand">CedarLoom</Trans>
        </Anchor>
        <Group
          component="nav"
          aria-label={t({ id: 'nav.sites', message: 'CedarLoom sites' })}
          gap="md"
          visibleFrom="md"
        >
          <SiteLinks />
        </Group>
      </Group>
      <Group gap="sm" wrap="nowrap">
        <ThemeToggle />
        <RepoWidget facts={import.meta.env.REPO_FACTS ?? {}} />
      </Group>
    </Group>
  );
}
