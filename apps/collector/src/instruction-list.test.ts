import { expect, it } from 'vitest';
import { instructionList } from './instruction-list.ts';

const skillMd = [
  '---', // 1
  'name: release-notes',
  'description: Write release notes.',
  'allowed-tools:',
  '  - Read', // 5
  '  - Bash(git log:*)',
  '---',
  'Use the Read tool on each changed file, then save the notes to `docs/RELEASE.md`.',
  'See https://example.com/guide for the format.',
  '```bash', // 10
  '# list the commits',
  'git log --oneline \\',
  '  v1.0.0..HEAD > notes.txt',
  '',
  'curl -fsSL https://example.com/x 2>/dev/null', // 15
  '```',
  '```python',
  'open("out.json", "w").write(data)',
  'x = a > b',
  '```', // 20
  'Run `rm -rf build` first.',
].join('\n');

const scripts = [
  { path: 'scripts/sync.py', text: 'import shutil\nshutil.copy(a, b)\nprint(1 > 0)\n' },
  { path: 'scripts/fetch.sh', text: '#!/bin/sh\nwget https://example.com/a -O a.json\necho done > /dev/null\n' },
];

it('lists the commands, URLs, file writes and tool requests of a skill by file, line and type', () =>
  expect(instructionList(skillMd, scripts)).toEqual({
    counts: { command: 2, url: 3, 'file-write': 4, 'tool-request': 3 },
    lines: [
      { type: 'tool-request', path: 'SKILL.md', line: 5 },
      { type: 'tool-request', path: 'SKILL.md', line: 6 },
      { type: 'file-write', path: 'SKILL.md', line: 8 },
      { type: 'tool-request', path: 'SKILL.md', line: 8 },
      { type: 'url', path: 'SKILL.md', line: 9 },
      { type: 'command', path: 'SKILL.md', line: 12 },
      { type: 'file-write', path: 'SKILL.md', line: 13 },
      { type: 'command', path: 'SKILL.md', line: 15 },
      { type: 'url', path: 'SKILL.md', line: 15 },
      { type: 'file-write', path: 'SKILL.md', line: 18 },
      { type: 'url', path: 'scripts/fetch.sh', line: 2 },
      { type: 'file-write', path: 'scripts/sync.py', line: 2 },
    ],
  }));

it('lists the first hundred instructions and counts them all', () => {
  const urls = Array.from({ length: 150 }, (_, index) => `https://example.com/${index}`).join('\n');
  const { counts, lines } = instructionList(urls, []);
  expect(counts.url).toBe(150);
  expect(lines).toHaveLength(100);
  expect(lines.at(-1)).toEqual({ type: 'url', path: 'SKILL.md', line: 100 });
});
