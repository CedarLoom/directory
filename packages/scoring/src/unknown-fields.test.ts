import { expect, it } from 'vitest';
import { readFrontmatter } from './frontmatter.ts';
import { unknownFields, unknownManifestKeys } from './unknown-fields.ts';

const file = (frontmatter: string) => readFrontmatter(`---\n${frontmatter}\n---\nBody.\n`);

it.each<[string, 'skill' | 'agent', string, string[]]>([
  ['a misspelled skill field', 'skill', 'name: pdf\ndescription: Fills forms.\nallowed_tools: Read', ['allowed_tools']],
  ['a field of another format', 'skill', 'name: pdf\nversion: 1.0.0\ntags: [pdf]', ['version', 'tags']],
  ['an agent field in a command', 'skill', 'description: Runs.\ntools: Read', ['tools']],
  [
    'a skill field in an agent',
    'agent',
    'name: reviewer\ndescription: Reviews.\nallowed-tools: Read',
    ['allowed-tools'],
  ],
])('finds %s', (_case, format, frontmatter, unknown) =>
  expect(unknownFields(file(frontmatter), format)).toEqual(unknown),
);

it.each<['skill' | 'agent', string]>([
  [
    'skill',
    'name: pdf\ndescription: Fills forms.\nwhen_to_use: Forms.\nallowed-tools: Read\nmetadata:\n  internal: true',
  ],
  ['agent', 'name: reviewer\ndescription: Reviews.\ntools: Read\ndisallowedTools: Bash\npermissionMode: plan'],
])('finds no unknown field in a %s file of known fields', (format, frontmatter) =>
  expect(unknownFields(file(frontmatter), format)).toEqual([]),
);

it('finds the plugin.json keys that Claude Code strips', () => {
  expect([
    unknownManifestKeys({ name: 'pdf', $schema: 'x', displayName: 'PDF', experimental: {} }),
    unknownManifestKeys({ name: 'pdf', mcp_servers: {}, Version: '1.0.0', optionalDependencies: [] }),
  ]).toEqual([[], ['mcp_servers', 'Version', 'optionalDependencies']]);
});
