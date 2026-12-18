import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { createFileRoute, notFound, stripSearchParams } from '@tanstack/react-router';
import { i18n } from '../../i18n.ts';
import { kindPluralLabels } from '../../labels.ts';
import { useKindRows } from '../../list/kind-rows.tsx';
import { ListPage } from '../../list/ListPage.tsx';
import { useShownSearch } from '../../list/use-shown-search.ts';
import { defaultSearch, listSearch } from '../../list-search.ts';
import { runMeta } from '../../meta-data.ts';
import { kindOfPath } from '../../vocabulary.ts';

export const Route = createFileRoute('/$kind/')({
  validateSearch: listSearch,
  // Default values stay out of the address, so the plain list has a plain link.
  search: { middlewares: [stripSearchParams(defaultSearch)] },
  // The rows of a kind do not change while the page is open, so a search change does not load them again.
  staleTime: Number.POSITIVE_INFINITY,
  loader: async ({ params }) => {
    const kind = kindOfPath(params.kind);
    if (kind === undefined) throw notFound();
    // Imported here, so the rows' reader stays out of the code every page loads.
    const { loadKindList } = await import('../../list/kind-rows.tsx');
    return { kind, preview: await loadKindList(kind) };
  },
  head: ({ loaderData }) => ({
    // The browser fetches the rows of the kind while it loads the page's code.
    links:
      loaderData === undefined
        ? []
        : [
            {
              rel: 'preload',
              href: `${import.meta.env.BASE_URL}data/v1/kinds/${loaderData.kind}.json`,
              as: 'fetch',
              crossOrigin: 'anonymous',
            },
          ],
    meta: [
      {
        title:
          loaderData === undefined
            ? undefined
            : t({
                id: 'kindList.title',
                message: `${i18n._(kindPluralLabels[loaderData.kind])} | CedarLoom Directory`,
              }),
      },
    ],
  }),
  component: KindItems,
});

function KindItems() {
  const { i18n: active } = useLingui();
  const { kind, preview } = Route.useLoaderData();
  const rows = useKindRows(kind);
  // Until the rows load, the page shows the preview of the default search.
  const shown = useShownSearch(Route.useSearch(), defaultSearch);
  const search = rows === undefined ? defaultSearch : shown;
  const navigate = Route.useNavigate();
  return (
    <ListPage
      title={active._(kindPluralLabels[kind])}
      kind={kind}
      rows={rows}
      preview={rows === undefined ? preview : undefined}
      runAt={runMeta.runAt}
      search={search}
      onSearchChange={(patch, replace) => navigate({ search: (previous) => ({ ...previous, ...patch }), replace })}
    />
  );
}
