import { expect, it } from 'vitest';
import { missingFiles } from './missing-files.ts';

const skill = (body: string) => `---\nname: pdf\ndescription: Fills forms.\n---\n${body}\n`;
const listing = [
  { path: 'SKILL.md', type: 'blob' },
  { path: 'forms.md', type: 'blob' },
  { path: 'scripts', type: 'tree' },
  { path: 'scripts/fill.py', type: 'blob' },
  { path: 'references', type: 'tree' },
  { path: 'references/api', type: 'tree' },
  { path: 'shared', type: 'blob' },
  { path: 'tests', type: 'tree' },
  { path: 'tests/cases.json', type: 'blob' },
];

it.each([
  ['a linked file', 'See [the guide](guide.md#setup).', ['guide.md']],
  ['a linked file in a folder the skill lacks', 'See ![chart](assets/chart.png "Chart").', ['assets/chart.png']],
  ['a linked file in a shipped folder', 'See [api](./references/api.md).', ['references/api.md']],
  ['an escaped link', 'See [notes](my%20notes.md).', ['my notes.md']],
  ['a skill folder path', 'Run `"${CLAUDE_SKILL_DIR}/scripts/render.sh" data.csv`.', ['scripts/render.sh']],
  ['a skill folder path without braces', 'Run $CLAUDE_SKILL_DIR/references/notes.md.', ['references/notes.md']],
  ['a script in a code span', 'Run `python scripts/check.py` first.', ['scripts/check.py']],
  ['a script in fenced code', '```bash\npython scripts/check.py --all\n```', ['scripts/check.py']],
  ['a script in a code span over two lines', 'Run `python\nscripts/check.py` first.', ['scripts/check.py']],
  ['a reference link', 'See [the manual][ref].\n\n[ref]: references/guide.md "Guide"', ['references/guide.md']],
])('finds %s that the folder does not ship', (_case, body, missing) =>
  expect(missingFiles(skill(body), listing)).toEqual(missing),
);

it.each([
  ['shipped files', 'Read [forms](forms.md) and run `scripts/fill.py`, then `${CLAUDE_SKILL_DIR}/scripts/fill.py`.'],
  [
    'web, anchor, absolute, home and plugin links',
    '[a](https://x.example/a.md) [b](#usage) [c](/etc/x.md) [d](~/.claude/x.md) [e](${CLAUDE_PLUGIN_ROOT}/x.md)',
  ],
  ['a path outside the folder', 'See [shared](../shared/README.md).'],
  ['a path in code outside the resource folders', 'Run `pytest tests/test_login.py` and edit `src/index.ts`.'],
  ['globs and placeholders in code', 'Run `scripts/run-*.py`, `scripts/run_<target>.py` or `scripts/run-${ENV}.sh`.'],
  ['a placeholder after the skill folder variable', 'Run ${CLAUDE_SKILL_DIR}/scripts/run-*.sh.'],
  ['a link to a pattern', 'See [a topic](references/{topic}.md).'],
  ['a link inside code', 'Write `[x](missing.md)` or `` `[y](missing.md)` `` as a link.'],
  [
    'link-like text that is no link',
    'Call handlers[name](event.md), write \\[x\\](not-a-link.md) or cite [Title](URL).',
  ],
  ['a path below a listed subfolder', 'See [deep](references/api/v2/users.md).'],
  ['a path through a listed file', 'See [linked](shared/notes.md).'],
  ['escaped backticks', 'Print \\`scripts/check.py\\` as it is.'],
  ['part of a quoted name with a blank', 'Run `python "scripts/generate report.py"`.'],
  ['an escaped home path', 'See [guide](%7E%2Fguide.md).'],
])('finds no missing file for %s', (_case, body) => expect(missingFiles(skill(body), listing)).toEqual([]));
