import { t } from '@lingui/core/macro';
import { createFileRoute } from '@tanstack/react-router';
import { AgentDataPage } from '../../agents/AgentDataPage.tsx';
import { rows } from '../../index-data.ts';

export const Route = createFileRoute('/for-agents/')({
  head: () => ({ meta: [{ title: t({ id: 'agents.title', message: 'Data for agents | CedarLoom Directory' }) }] }),
  component: () => <AgentDataPage rows={rows} />,
});
