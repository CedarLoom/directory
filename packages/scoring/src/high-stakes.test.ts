import { expect, it } from 'vitest';
import { readFrontmatter } from './frontmatter.ts';
import { isHighStakes } from './high-stakes.ts';

const skill = (description: string, body: string) =>
  readFrontmatter(`---\nname: s\ndescription: ${description}\n---\n${body}`);

it.each([
  ['its name', skill('Sets up a project.', ''), 'secure-database-setup', []],
  ['its description', skill('Configures OAuth sign-in.', ''), 'sign-in', []],
  ['a tag', skill('Ships charts.', ''), 'charts', ['kubernetes']],
  ['a heading', skill('Builds a backend.', '# Backend\n\n## Row-level security\n'), 'backend', []],
  ['a phrase across separators', skill('Rotates an API_KEY.', ''), 'rotate', []],
] as const)('labels a skill high stakes by %s', (_place, frontmatter, name, tags) =>
  expect(isHighStakes(frontmatter, name, tags)).toBe(true),
);

it.each([
  [
    'a topic word in body text outside a heading',
    skill('Fills PDF forms.', 'Opens a password-protected PDF.\n'),
    'pdf-forms',
  ],
  ['a topic word inside a longer word', skill('Writes an authority list.', '# Authors\n'), 'authors'],
] as const)('leaves a skill unlabeled with %s', (_case, frontmatter, name) =>
  expect(isHighStakes(frontmatter, name, [])).toBe(false),
);
