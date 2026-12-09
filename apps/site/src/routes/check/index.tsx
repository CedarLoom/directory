import { t } from '@lingui/core/macro';
import { createFileRoute } from '@tanstack/react-router';
import { CheckPage } from '../../check/CheckPage.tsx';

export const Route = createFileRoute('/check/')({
  loader: async () => {
    const { loadRubrics } = await import('../../method/rubrics.ts');
    return loadRubrics();
  },
  head: () => ({ meta: [{ title: t({ id: 'check.title', message: 'Check a file | CedarLoom Directory' }) }] }),
  component: Check,
});

function Check() {
  return <CheckPage rubrics={Route.useLoaderData()} />;
}
