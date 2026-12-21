import { Trans } from '@lingui/react/macro';
import { Anchor, Menu, UnstyledButton } from '@mantine/core';
import { products } from '../brand/products.generated.ts';

// This site's entry of the shared list, current on every page of the Directory.
export const ownSite = 'https://cedarloom.github.io/directory/';

/** A product's name, with its status when it is not stable yet. */
function ProductLabel({ name, experimental }: { name: string; experimental: boolean }) {
  return experimental ? <Trans id="nav.experimental">{name} (Experimental)</Trans> : name;
}

/** The CedarLoom products, each in the same tab, so they read as one site: the sidebar's list. */
export function ProductLinks() {
  return products.map(({ name, url, experimental }) => (
    <Anchor key={url} href={url} aria-current={url === ownSite ? 'true' : undefined}>
      <ProductLabel name={name} experimental={experimental} />
    </Anchor>
  ));
}

/** The product switcher of the top bar every CedarLoom site shares: a menu of the CedarLoom products. */
export function ProductMenu() {
  return (
    // In the header's nav, not a portal: the items belong to its landmark and take its link styles.
    <Menu position="bottom-start" withinPortal={false}>
      <Menu.Target>
        <UnstyledButton className="site-products">
          <Trans id="nav.products">Products</Trans>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {products.map(({ name, url, experimental }) => (
          <Menu.Item key={url} component="a" href={url} aria-current={url === ownSite ? 'true' : undefined}>
            <ProductLabel name={name} experimental={experimental} />
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
