import { t } from '@lingui/core/macro';
import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import { graph } from '../../graph/graph-data.ts';
import { defaultGraphSearch, graphSearch } from '../../graph/graph-search.ts';
import { GraphPage } from '../../graph/GraphPage.tsx';
import { useShownSearch } from '../../list/use-shown-search.ts';

export const Route = createFileRoute('/graph/')({
  validateSearch: graphSearch,
  search: { middlewares: [stripSearchParams(defaultGraphSearch)] },
  head: () => ({ meta: [{ title: t({ id: 'graph.title', message: 'Graph | CedarLoom Directory' }) }] }),
  component: Graph,
});

function Graph() {
  const navigate = Route.useNavigate();
  return (
    <GraphPage
      graph={graph}
      search={useShownSearch(Route.useSearch(), defaultGraphSearch)}
      onSearchChange={(patch) => navigate({ search: (previous) => ({ ...previous, ...patch }) })}
    />
  );
}
