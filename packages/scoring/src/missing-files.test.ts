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
];

it.each([
  ['a linked file', 'See [the guide](guide.md#setup).', ['guide.md']],
  ['a linked file in a folder the skill lacks', 'See ![chart](assets/chart.png "Chart").', ['assets/chart.png']],
  ['a linked file in a shipped folder', 'See [api](./references/api.md).', ['references/api.md']],
  ['an escaped link', 'See [notes](my%20notes.md).', ['my notes.md']],
  ['a skill folder path', 'Run `"${CLAUDE_SKILL_DIR}/scripts/render.sh" data.csv`.', ['scripts/render.sh']],
  ['a script in a code span', 'Run `python scripts/check.py` first.', ['scripts/check.py']],
  ['a script in fenced code', '```bash\npython scripts/check.py --all\n```', ['scripts/check.py']],
])('finds %s that the folder does not ship', (_case, body, missing) =>
  expect(missingFiles(skill(body), listing)).toEqual(missing),
);

it.each([
  ['shipped files', 'Read [forms](forms.md) and run `scripts/fill.py`, then `${CLAUDE_SKILL_DIR}/scripts/fill.py`.'],
  [
    'web, anchor, absolute and plugin links',
    '[a](https://x.example/a.md) [b](#usage) [c](/etc/x.md) [d](${CLAUDE_PLUGIN_ROOT}/x.md)',
  ],
  ['a path outside the folder', 'See [shared](../shared/README.md).'],
  ['a path in code whose first folder the skill lacks', 'Edit `src/index.ts` and run `bin/build.sh`.'],
  ['a link inside code', 'Write `[x](missing.md)` as a link.'],
  ['a path below the listed depth', 'See [deep](references/api/v2/users.md).'],
  ['a path through a listed file', 'See [linked](shared/notes.md).'],
])('finds no missing file for %s', (_case, body) => expect(missingFiles(skill(body), listing)).toEqual([]));
