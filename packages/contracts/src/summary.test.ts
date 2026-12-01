import { expect, it } from 'vitest';
import { summaryText } from './summary.ts';

it.each([
  ['two sentences', 'Formats code on save with Prettier. It runs after each edit.'],
  ['a question', 'Asks what changed? Then writes the release notes.'],
  ['300 characters', `${'a'.repeat(299)}.`],
  ['a version and a dotted name', 'Adds Node.js 26 support to the v1.2 build.'],
])('accepts %s', (_name, text) => expect(summaryText.safeParse(text).error).toBeUndefined());

it.each([
  ['an empty text', ''],
  ['301 characters', `${'a'.repeat(300)}.`],
  ['three sentences', 'Formats code. Runs tests. Opens a pull request.'],
  ['a link', 'Formats code; see https://example.test/docs for setup.'],
  ['a link in capitals', 'Formats code; see HTTPS://EXAMPLE.TEST.'],
  ['a www host', 'Formats code; see www.example.test.'],
  ['a host name', 'Formats code; install it from formatter.dev first.'],
  ['a mail address', 'Formats code. Write to dev@example.test for help.'],
  ['bold Markdown', 'Formats code with **Prettier** on save.'],
  ['a Markdown link', 'Formats code with [Prettier](docs).'],
  ['a Markdown heading', '# Formats code on save.'],
  ['inline code', 'Formats code with `prettier --write`.'],
  ['HTML', 'Formats code <b>on save</b>.'],
  ['an HTML entity', 'Formats code &amp; runs tests.'],
  ['a line break', 'Formats code.\nRuns tests.'],
  ['a leading space', ' Formats code.'],
  ['a safety claim', 'A safe plugin that formats code.'],
  ['an official claim', 'The official formatter plugin for Claude Code.'],
  ['an endorsement', 'A formatter endorsed by Anthropic.'],
])('refuses %s', (_name, text) => expect(summaryText.safeParse(text).success).toBe(false));
