import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { Kind } from '../data-types.ts';
import { kindPluralLabels } from '../labels.ts';
import { kindPaths } from '../vocabulary.ts';
import { SiteLinks } from './SiteLinks.tsx';

const NavLink = createLink(Anchor);

const navKinds: readonly Kind[] = ['skill', 'plugin', 'agent', 'hook', 'mcp-server', 'output-style', 'marketplace'];

/** The sidebar's links: the Directory's own pages, and on a phone also the CedarLoom sites of the top bar. */
export function SiteNav({ onNavigate }: { onNavigate: () => void }) {
  const { i18n, t } = useLingui();
  return (
    <>
      {/* A link to the open page closes the phone sidebar too; the click bubbles up from the link, also from the keyboard. */}
      <Stack gap={0} onClick={onNavigate}>
        <NavLink to="/" activeOptions={{ exact: true, includeSearch: false }}>
          <Trans id="nav.home">Overview</Trans>
        </NavLink>
        {navKinds.map((kind) => (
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
      </Stack>
      <Stack
        component="nav"
        aria-label={t({ id: 'nav.sites', message: 'CedarLoom sites' })}
        gap={0}
        hiddenFrom="sm"
        className="site-nav-sites"
      >
        <SiteLinks />
      </Stack>
    </>
  );
}
