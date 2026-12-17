import { expect, it } from 'vitest';
import { isHighStakes } from './high-stakes.ts';

const skill = (name: string, description: string, body = '', tags: readonly string[] = []) => ({
  name,
  description,
  tags,
  body,
});

it.each([
  ['its name', skill('secure-database-setup', 'Sets up a project.')],
  ['its description', skill('sign-in', 'Configures OAuth2 sign-in with JWTs.')],
  ['a tag', skill('charts', 'Ships charts.', '', ['kubernetes'])],
  ['a heading', skill('backend', 'Builds a backend.', '# Backend\n\n## Row-level security\n')],
  [
    'a heading with CRLF line ends',
    skill('backend', 'Builds a backend.', '# Backend\r\n\r\n## Row-level security\r\n'),
  ],
  ['a heading in a block quote', skill('backend', 'Builds a backend.', '> ## Database\n')],
  ['a heading with a line separator', skill('backend', 'Builds a backend.', '## Database setup\u2028\n')],
  ['a heading with a paragraph separator inside', skill('backend', 'Builds a backend.', '## Database\u2029 setup\n')],
  ['a heading with a lone carriage return', skill('backend', 'Builds a backend.', '## Database setup\rmore\n')],
  ['a phrase across separators', skill('rotate', 'Rotates an API_KEY.')],
])('labels a skill high stakes by %s', (_place, item) => expect(isHighStakes(item)).toBe(true));

it.each([
  [
    'a topic word in body text outside a heading',
    skill('pdf-forms', 'Fills PDF forms.', 'Opens a password-protected PDF.\n'),
  ],
  ['a topic word inside a longer word', skill('authors', 'Writes an authority list.', '# Authors\n')],
  ['a comment in a fenced code block', skill('pdf-forms', 'Fills PDF forms.', '```bash\n# Set your API key\n```\n')],
  [
    'a comment in a fenced code block of a list item',
    skill('pdf-forms', 'Fills PDF forms.', '- ```bash\n  # Set your API key\n  ```\n'),
  ],
  ['a phrase split across two texts', skill('rest-api', 'Key helpers for REST clients.')],
  ['a vault of notes', skill('obsidian-notes', 'Organizes notes in your Obsidian vault.')],
])('leaves a skill unlabeled with %s', (_case, item) => expect(isHighStakes(item)).toBe(false));
