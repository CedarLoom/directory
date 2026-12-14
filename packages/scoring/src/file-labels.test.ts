import { expect, it } from 'vitest';
import { duplicatesInstructions } from './duplicate-instructions.ts';
import { unknownTools } from './known-tools.ts';
import { namesRetiredModel } from './retired-models.ts';

it('names the tools no host defines, not a rule, an MCP tool or a tool of another host', () =>
  expect([
    unknownTools('Bash, Frobnicate'),
    unknownTools('Bash(git diff:*) Read mcp__docs__search'),
    unknownTools(['read', 'run_shell_command', 'Task', 'search_web']),
  ]).toEqual([['Frobnicate'], [], []]));

const repeated = 'Always run the tests before you commit a change.';

it.each([
  ['a key given twice', '---\nname: a\ndescription: One.\ndescription: Two.\n---\nBody.\n', true],
  ['a repeated instruction line', `---\nname: a\n---\n- ${repeated}\n\n${repeated}\n`, true],
  ['a repeated line in a code block', `---\nname: a\n---\n${repeated}\n\n\`\`\`\n${repeated}\n\`\`\`\n`, false],
  ['a line repeated in a quoted list', `---\nname: a\n---\n- ${repeated}\n\n> - ${repeated}\n`, false],
  ['a repeated short line or heading', '---\nname: a\n---\n## Example\n- Yes\n## Example\n- Yes\n', false],
  [
    'a repeated lead-in or form field',
    '---\nname: a\n---\nUse the Bash tool to resolve the path:\n\n**Severity**: [Blocker | Major | Nit] for this finding.\n\nUse the Bash tool to resolve the path:\n\n**Severity**: [Blocker | Major | Nit] for this finding.\n',
    false,
  ],
])('labels %s as a duplicate instruction or not', (_, text, duplicated) =>
  expect(duplicatesInstructions(text)).toBe(duplicated),
);

it('flags a retired model id, but not a current one, a longer id that starts alike or a family name', () =>
  expect(
    [
      'model: claude-2.1',
      'Call claude-sonnet-5-5.',
      'Ask gpt-4-turbo.',
      'Ask gpt-4o or gpt-4.1.',
      'Ask gpt-5 and later; const [o1, o3] = pair;',
      'Use GPT-4 for this.',
      'Set it to gemini-2.5-flash-lite.',
    ].map(namesRetiredModel),
  ).toEqual([true, false, true, false, false, false, false]));
