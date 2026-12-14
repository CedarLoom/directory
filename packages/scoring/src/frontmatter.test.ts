import { expect, it } from 'vitest';
import { listingTokens, readFrontmatter } from './frontmatter.ts';

it('reads a block scalar and an indented continuation as their lines joined by spaces', () => {
  const { fields } = readFrontmatter(
    '---\ndescription: >-\n  Reviews a diff\n  for bugs.\nsummary: Lints\n  each file.\ntools:\n  - Read\n---\nBody\n',
  );
  expect(Object.fromEntries(fields)).toEqual({
    description: 'Reviews a diff for bugs.',
    summary: 'Lints each file.',
    tools: ['Read'],
  });
});

it('reads a plain value that starts on the next line and a block scalar with an indentation indicator', () => {
  const { fields } = readFrontmatter('---\ndescription:\n  Reviews a diff.\nsummary: |2\n  Lints.\n---\nBody\n');
  expect(Object.fromEntries(fields)).toEqual({ description: 'Reviews a diff.', summary: 'Lints.' });
});

it.each([
  // 11 + 24 characters: 9 tokens.
  [
    'a listed skill',
    'skill',
    '---\nname: review-diff\ndescription: Reviews a diff for bugs.\nlicense: MIT\n---\nBody\n',
    9,
  ],
  [
    'a user-only skill',
    'skill',
    '---\nname: review-diff\ndescription: Reviews a diff for bugs.\ndisable-model-invocation: true\n---\nBody\n',
    0,
  ],
  [
    'a skill that keeps model invocation on with false',
    'skill',
    '---\nname: review-diff\ndescription: Reviews a diff for bugs.\ndisable-model-invocation: false\n---\nBody\n',
    9,
  ],
  [
    'a skill with when_to_use',
    'skill',
    '---\nname: review-diff\ndescription: Reviews a diff for bugs.\nwhen_to_use: Before a merge.\n---\nBody\n',
    13,
  ],
  // 11 characters of the name and 1,536 of the description cap: 387 tokens.
  [
    'a skill over the description cap',
    'skill',
    `---\nname: review-diff\ndescription: ${'x'.repeat(2000)}\n---\nBody\n`,
    387,
  ],
  // An agent's description is not cut: 11 + 2,000 characters, 503 tokens.
  [
    'an agent over the skill cap',
    'agent',
    `---\nname: review-diff\ndescription: ${'x'.repeat(2000)}\n---\nBody\n`,
    503,
  ],
  ['a file without frontmatter', 'skill', '# Review\n', 0],
] as const)('counts the listing tokens of %s', (_case, format, text, tokens) =>
  expect(listingTokens(readFrontmatter(text), format)).toBe(tokens),
);
