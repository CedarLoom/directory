import { Trans } from '@lingui/react/macro';
import { Anchor, Menu, UnstyledButton } from '@mantine/core';
import { products } from '../brand/products.generated.ts';

// This site's entry of the shared list, current on every page of the Directory.
export const ownSite = 'https://cedarloom.github.io/directory/';

/** The CedarLoom products, each in the same tab, so they read as one site: the sidebar's list. */
export function ProductLinks() {
  return products.map(({ label, url }) => (
    <Anchor key={url} href={url} aria-current={url === ownSite ? 'true' : undefined}>
      {label}
    </Anchor>
  ));
}

/** The product switcher of the top bar every CedarLoom site shares: a menu of the CedarLoom products. */
export function ProductMenu() {
  return (
    <Menu position="bottom-start">
      <Menu.Target>
        <UnstyledButton className="site-products">
          <Trans id="nav.products">Products</Trans>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {products.map(({ label, url }) => (
          <Menu.Item key={url} component="a" href={url} aria-current={url === ownSite ? 'true' : undefined}>
            {label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
