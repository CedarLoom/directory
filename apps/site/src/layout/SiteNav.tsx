import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import { kindPluralLabels } from '../labels.ts';
import { kindPaths, kinds } from '../vocabulary.ts';
import { ProductLinks } from './ProductLinks.tsx';
import { SponsorLink } from './SponsorLink.tsx';

const NavLink = createLink(Anchor);

/** The sidebar's links: the Directory's own pages, and below the top bar's width for them also the CedarLoom products. */
export function SiteNav({ onNavigate }: { onNavigate: () => void }) {
  const { i18n, t } = useLingui();
  return (
    <>
      {/* A link to the open page closes the phone menu too; the click bubbles up from the link, also from the keyboard. */}
      <Stack gap={0} onClick={onNavigate}>
        <NavLink to="/" activeOptions={{ exact: true, includeSearch: false }}>
          <Trans id="nav.home">Overview</Trans>
        </NavLink>
        {kinds.map((kind) => (
          <NavLink
            key={kind}
            to="/$kind/"
            params={{ kind: kindPaths[kind] }}
            activeOptions={{ exact: true, includeSearch: false }}
          >
            {i18n._(kindPluralLabels[kind])}
          </NavLink>
        ))}
        <NavLink to="/method/">
          <Trans id="nav.method">Method</Trans>
        </NavLink>
        <NavLink to="/check/">
          <Trans id="nav.check">Check a file</Trans>
        </NavLink>
        <NavLink to="/for-agents/">
          <Trans id="nav.agents">Data for agents</Trans>
        </NavLink>
        <SponsorLink hiddenFrom="md" />
      </Stack>
      <Stack
        component="nav"
        aria-label={t({ id: 'nav.productList', message: 'CedarLoom products' })}
        gap={0}
        hiddenFrom="md"
        className="site-nav-products"
      >
        <ProductLinks />
      </Stack>
    </>
  );
}
