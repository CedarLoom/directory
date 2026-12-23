import icon from '@cedarloom/brand/cedarloom-icon.svg?no-inline';
import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Burger, Group } from '@mantine/core';
import { RepoWidget } from './RepoWidget.tsx';
import { ProductMenu } from './ProductLinks.tsx';
import { SponsorLink } from './SponsorLink.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

/**
 * The top bar every CedarLoom site shares: the menu button on a phone, the CedarLoom home link, the product switcher, the theme
 * toggle, the sponsor link and the repository link.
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
          aria-label={t({ id: 'nav.productList', message: 'CedarLoom products' })}
          visibleFrom="md"
        >
          <ProductMenu />
        </Group>
      </Group>
      <Group gap="sm" wrap="nowrap">
        <SponsorLink className="site-sponsor" visibleFrom="md" />
        <ThemeToggle />
        <RepoWidget facts={import.meta.env.REPO_FACTS ?? {}} />
      </Group>
    </Group>
  );
}
