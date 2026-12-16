import { summaryText } from '@directory/contracts';
import { expect, it } from 'vitest';
import { withSafeCharacters } from './safe-characters.ts';

it.each([
  [
    'dotted JavaScript library and non-TLD file names',
    'Guides Three.js scenes, loads .blend and .glb files, and reads SKILL.md and tsconfig.json.',
    'Guides Three js scenes, loads blend and glb files, and reads SKILL and tsconfig json.',
  ],
  [
    'Latin abbreviations',
    'Formats files (e.g., Python vs. Go, i.e. typed code, etc.) on save. E.g., tabs become spaces.',
    'Formats files (for example, Python versus Go, that is typed code, etc) on save. For example, tabs become spaces.',
  ],
  [
    'prose colons, slashes, plus signs, percent, ampersands, underscores and backticks',
    'Covers three areas: C/C++, UI/UX, A/B tests, N+1 queries, Node 18+, 95% coverage, R&D & `egui_kittest` read/write and/or I/O.',
    'Covers three areas; C and C plus plus, UI and UX, A-B tests, N plus 1 queries, Node 18 plus, 95 percent coverage, R and D and egui-kittest read or write or I-O.',
  ],
  [
    'typographic spaces, minus sign and ellipses',
    'Runs in 1\u2009\u2212\u202F5\u00A0seconds, checks setups\u2026 and logs outputs...',
    'Runs in 1 - 5 seconds, checks setups, and logs outputs.',
  ],
])('repairs %s so valid text passes the summary contract', (_name, raw, expected) => {
  const repaired = withSafeCharacters(raw);
  expect(repaired).toBe(expected);
  expect(summaryText.safeParse(repaired).success).toBe(true);
});

it.each([
  ['a URL with scheme', 'Formats code; see https://example.test/docs for setup.'],
  ['a host with a port', 'Serves docs on localhost:8080 while you edit.'],
  ['a host on an IANA TLD', 'Deploys previews to preview.vercel.app on push.'],
  ['a host with a path', 'Install it from evil.me/setup to get started.'],
  ['a host after a sentence break with a path', 'Get it at Evil. Com/setup today.'],
  ['a spaced host before a TLD', 'Install it from evil .com/setup to get started.'],
  ['an arbitrary .md host', 'Visit evil.md for installation instructions.'],
  ['a two-segment relative path', 'Reads etc/passwd and config/private on startup.'],
  ['a multi-segment file path', 'Reads src/utils/index.ts on startup.'],
  ['an IPv4 address', 'Download from 203.0.113.5 today.'],
  ['an IPv4 address with a path', 'Install it from 3405803781/setup today.'],
  ['a dotted version number', 'Supports Python 3.12 and the v2.1 API.'],
  ['a malformed abbreviation', 'Formats e.g.x files on save.'],
  ['an HTML entity', 'Formats code &amp; runs tests.'],
  ['Markdown italics', 'See _italic_ text here.'],
  ['a mailto prefix', 'Write to mailto: user@example.test for help.'],
  ['a claim inside backticks', 'A `safe` formatter for Claude Code.'],
  ['a hyphenated claim', 'Writes type-safe schemas and best-effort retries.'],
])('keeps %s refused by the summary contract', (_name, raw) => {
  expect(summaryText.safeParse(withSafeCharacters(raw)).success).toBe(false);
});
