import { Anchor } from '@mantine/core';
import { sites } from '../brand/sites.generated.ts';

// This site's entry of the shared list, current on every page of the Directory.
export const ownSite = 'https://cedarloom.github.io/directory/';

/** The CedarLoom sites, each in the same tab, so they read as one site. */
export function SiteLinks() {
  return sites.map(({ label, url }) => (
    <Anchor key={url} href={url} aria-current={url === ownSite ? 'true' : undefined}>
      {label}
    </Anchor>
  ));
}
