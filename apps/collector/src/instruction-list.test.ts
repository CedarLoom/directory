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

const typesAt = (text: string, line: number, files: { path: string; text: string }[] = []) =>
  instructionList(text, files)
    .lines.filter((entry) => entry.line === line)
    .map(({ type }) => type);

it.each([
  ['make 2> err.log', ['command', 'file-write']],
  ['make &> all.log', ['command', 'file-write']],
  ['make >| out.txt', ['command', 'file-write']],
  ['make 2>/dev/null', ['command']],
  ['echo done >> /dev/null.txt', ['command', 'file-write']],
  ['make 2>&1', ['command']],
  ['make 2>$null', ['command']],
  ["sed -e 's/a/b/' -i notes.txt", ['command', 'file-write']],
])('reads the bash line %j as %j', (line, types) => expect(typesAt(`\`\`\`bash\n${line}\n\`\`\``, 2)).toEqual(types));

it.each([
  ['open(path, "w")', ['file-write']],
  ['open(path, "r+b")', ['file-write']],
  ['open(path, "ascii")', []],
  ['window.open(url, "about:blank")', []],
  ['df = df.rename(columns=names)', []],
  ['fs.rename(a, b)', ['file-write']],
])('reads the script line %j as %j', (line, types) =>
  expect(typesAt('', 1, [{ path: 'scripts/run.py', text: line }])).toEqual(types),
);

it.each([
  ['Never edit `package-lock.json` by hand.', []],
  ['Edit `package.json` to add the script.', ['file-write']],
])('reads the sentence %j as %j', (line, types) => expect(typesAt(line, 1)).toEqual(types));

it('reads an allowed-tools list at the first column and no empty list', () => {
  expect(typesAt('---\nallowed-tools:\n- Read\n---\n', 3)).toEqual(['tool-request']);
  expect(typesAt('---\nallowed-tools:\n- Bash\n  (git log:*)\n- Read\n---\n', 5)).toEqual(['tool-request']);
  expect(instructionList('---\nallowed-tools: []\n---\n', []).counts['tool-request']).toBe(0);
  expect(instructionList('---\nallowed-tools: ~\n---\n', []).counts['tool-request']).toBe(0);
});

it('reads a fence line inside a longer fence as code, and a comment ending in a backslash continues nothing', () => {
  const text = ['````bash', '```', '# see C:\\', 'touch out.txt', '````'].join('\n');
  expect([typesAt(text, 2), typesAt(text, 4), typesAt(text, 5)]).toEqual([['command'], ['command', 'file-write'], []]);
});

it.each([
  ['echo x # see \\', ['command']],
  ['echo x\\\\', ['command']],
  ['echo x \\', []],
  ['printf \'%s\\n\' "literal # text" \\', []],
])('after the bash line %j reads the next line as %j', (line, types) =>
  expect(typesAt(`\`\`\`bash\n${line}\necho y\n\`\`\``, 3)).toEqual(types),
);

const urlScript = (path: string) => ({ path, text: 'curl https://example.com/a' });

it('lists and counts once the same line of two scripts whose names are no record path', () => {
  expect(instructionList('', [urlScript('scripts/run tests.sh'), urlScript('scripts/a b.sh')])).toMatchObject({
    counts: { url: 1 },
    lines: [{ type: 'url', path: 'scripts/', line: 1 }],
  });
});
