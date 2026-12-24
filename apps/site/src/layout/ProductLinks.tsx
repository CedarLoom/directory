import { Trans } from '@lingui/react/macro';
import { Anchor } from '@mantine/core';
import { products } from '../brand/products.generated.ts';

// This site's entry of the shared list, current on every page of the Directory.
export const ownSite = 'https://cedarloom.github.io/directory/';

/** A product's name, with its status when it is not stable yet. */
function ProductLabel({ name, experimental }: { name: string; experimental: boolean }) {
  return experimental ? <Trans id="nav.experimental">{name} (Experimental)</Trans> : name;
}

/** The main CedarLoom products, each with its line and in the same tab, so they read as one site: the sidebar's list. */
export function ProductLinks() {
  return products.map(({ name, line, url, experimental }) => (
    <Anchor key={url} href={url} aria-current={url === ownSite ? 'true' : undefined}>
      <span>
        <ProductLabel name={name} experimental={experimental} /> <span className="site-product-line">{line}</span>
      </span>
    </Anchor>
  ));
}

/**
 * The product switcher of the top bar every CedarLoom site shares: a disclosure of the main CedarLoom products. A native
 * details element, as a menu component would put about 25 kB on every page, past the shared weight budget.
 */
export function ProductMenu() {
  return (
    <details className="site-products">
      <summary>
        <Trans id="nav.products">Products</Trans>
      </summary>
      <div className="site-products-list">
        <ProductLinks />
      </div>
    </details>
  );
}
