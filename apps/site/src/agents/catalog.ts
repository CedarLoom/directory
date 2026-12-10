import { i18n } from '../i18n.ts';
import { messages } from '../locales/en/agents.po';

// Each module of this folder that shows text imports this one, so the text loads with the route before its first render.
i18n.load('en', messages);
