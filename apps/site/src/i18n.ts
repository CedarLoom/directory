import { i18n } from '@lingui/core';
import { messages } from './locales/en/messages.po';

// English only: the shared catalog is activated once, before the first render on the server and in the browser; each page folder's
// catalog.ts adds the text of its page.
i18n.loadAndActivate({ locale: 'en', messages });

export { i18n };
