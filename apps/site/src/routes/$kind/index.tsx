import { t } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { createFileRoute, notFound, redirect, stripSearchParams } from '@tanstack/react-router';
import { useMemo } from 'react';
import { i18n } from '../../i18n.ts';
import { rows } from '../../index-data.ts';
import { kindPluralLabels } from '../../labels.ts';
import { ListPage } from '../../list/ListPage.tsx';
import { useShownSearch } from '../../list/use-shown-search.ts';
import { defaultSearch, listSearch } from '../../list-search.ts';
import { runMeta } from '../../meta-data.ts';
import { formerCatalogPath, kindOfPath, kindPaths } from '../../vocabulary.ts';

export const Route = createFileRoute('/$kind/')({
  validateSearch: listSearch,
  // Default values stay out of the address, so the plain list has a plain link.
  search: { middlewares: [stripSearchParams(defaultSearch)] },
  loader: ({ params }) => {
    if (params.kind === formerCatalogPath)
      throw redirect({ to: '/$kind/', params: { kind: kindPaths.marketplace }, search: true });
    const kind = kindOfPath(params.kind);
    if (kind === undefined) throw notFound();
    return kind;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title:
          loaderData === undefined
            ? undefined
            : t({ id: 'kindList.title', message: `${i18n._(kindPluralLabels[loaderData])} | CedarLoom Directory` }),
      },
    ],
  }),
  component: KindItems,
});

function KindItems() {
  const { i18n: active } = useLingui();
  const kind = Route.useLoaderData();
  const search = useShownSearch(Route.useSearch(), defaultSearch);
  const navigate = Route.useNavigate();
  const kindRows = useMemo(() => rows.filter((row) => row.kind === kind), [kind]);
  return (
    <ListPage
      title={active._(kindPluralLabels[kind])}
      intro={
        kind === 'marketplace' ? (
          <Trans id="kindList.catalogIntro">
            A catalog is a Claude Code plugin marketplace. A marketplace of one plugin is listed as that plugin when the
            Directory lists the plugin.
          </Trans>
        ) : undefined
      }
      rows={kindRows}
      runAt={runMeta.runAt}
      search={search}
      onSearchChange={(patch, replace) => navigate({ search: (previous) => ({ ...previous, ...patch }), replace })}
    />
  );
}
