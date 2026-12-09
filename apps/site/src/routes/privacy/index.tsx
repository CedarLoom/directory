import { t } from '@lingui/core/macro';
import { createFileRoute } from '@tanstack/react-router';
import { PrivacyPage } from '../../privacy/PrivacyPage.tsx';

export const Route = createFileRoute('/privacy/')({
  head: () => ({ meta: [{ title: t({ id: 'privacy.title', message: 'Privacy | CedarLoom Directory' }) }] }),
  component: PrivacyPage,
});
