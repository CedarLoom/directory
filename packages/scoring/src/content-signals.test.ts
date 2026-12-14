import { expect, it } from 'vitest';
import { componentShares, readmeSignals } from './content-signals.ts';
import { skillFileSignals } from './file-signals.ts';

const skillFile = `---
name: release-notes
description: Writes release notes from merged pull requests. Use when the user asks for a changelog.
---
# Release notes

## Steps

1. List the merged pull requests.
2. Group them by label.

###  Step 3: Write

Write one line per change.

## Example

\`\`\`text
1. Not a step: inside a code block.
## Limits: not a heading inside a code block.
\`\`\`

**Example 2:**

\`\`\`text
Fixed the login.
\`\`\`

## Pitfalls

- Never list a reverted change.
`;

it('reads the content signals of a SKILL.md outside its code blocks', () =>
  expect(skillFileSignals(skillFile, 'release-notes', [])).toMatchObject({
    whenToUse: true,
    // Two fenced blocks, the Example heading and the Example 2 label.
    exampleBlocks: 4,
    // Two ordered items and the Step 3 heading.
    stepCount: 3,
    limits: true,
    progressiveDisclosure: true,
  }));

it.each([
  ['Use this skill when a diff is ready.', true],
  ['Invoke before a release.', true],
  ['Use proactively when a diff is ready.', true],
  ['Should be used for every migration.', true],
  ['在审查代码时使用。适用于拉取请求。', true],
  ['Writes release notes.', false],
  ['A useful tool for teams.', false],
])('reads when to use from the description %j', (description, says) =>
  expect(skillFileSignals(`---\nname: a\ndescription: ${description}\n---\nBody.\n`, 'a', []).whenToUse).toBe(says),
);

it.each([
  ['- Never push.\n- Do not merge.\n', true],
  ['- Never push.\n', false],
  ['Do not use this for secrets.\n', true],
  ['```\n- Never push.\n- Do not merge.\n```\n', false],
])('reads limits from prohibitions and phrases: %j', (body, limits) =>
  expect(skillFileSignals(`---\nname: a\ndescription: x\n---\n${body}`, 'a', []).limits).toBe(limits),
);

const longBody = (links: string) => `---\nname: a\ndescription: x\n---\n${'Line.\n'.repeat(201)}${links}\n`;
const entries = [
  { path: 'references', type: 'tree' },
  { path: 'references/a.md', type: 'blob' },
  { path: 'references/b.md', type: 'blob' },
  { path: 'references/deep', type: 'tree' },
];

it('needs two links to listed files for progressive disclosure past 200 body lines, and leaves it out without a folder', () =>
  expect([
    skillFileSignals(longBody('[a](references/a.md) [b](references/b.md)'), 'a', entries).progressiveDisclosure,
    skillFileSignals(longBody('[a](references/a.md) [c](references/c.md)'), 'a', entries).progressiveDisclosure,
    // A folder, and a file below the listed levels, is no listed file.
    skillFileSignals(longBody('[a](references/a.md) [d](references/deep/)'), 'a', entries).progressiveDisclosure,
    skillFileSignals(longBody('[a](references/a.md) [e](references/deep/e.md)'), 'a', entries).progressiveDisclosure,
    'progressiveDisclosure' in skillFileSignals(longBody(''), 'a'),
  ]).toEqual([true, false, false, false, false]));

it('reads install and usage headings of a README', () =>
  expect([
    readmeSignals('# Kit\n\n## Getting started\n\n## Commands\n'),
    readmeSignals('# Kit\n\n```\n## Install\n```\n'),
    readmeSignals(undefined),
  ]).toEqual([
    { readmeInstall: true, readmeUsage: true },
    { readmeInstall: false, readmeUsage: false },
    { readmeInstall: false, readmeUsage: false },
  ]));

const examples = '```\na\n```\n```\nb\n```\n';

it('shares the component files that say when to use them, a command by a description of 20 characters', () =>
  expect(
    componentShares(
      [
        { component: 'skill', description: 'Use when a diff is ready.', body: examples },
        { component: 'agent', description: 'Reviews code.', body: '' },
        { component: 'command', description: 'Builds the project.', body: '' },
        { component: 'command', description: 'Builds the project and reports.', body: examples },
      ],
      undefined,
    ),
  ).toEqual({ componentWhenShare: 0.5, componentExampleShare: 0.5 }));

it('lets the README stand in at half a share for a plugin without component files', () =>
  expect([componentShares([], `Use when you deploy.\n\n${examples}`), componentShares([], 'Deploys.')]).toEqual([
    { componentWhenShare: 0.5, componentExampleShare: 0.5 },
    { componentWhenShare: 0, componentExampleShare: 0 },
  ]));
