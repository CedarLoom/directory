import { expect, it } from 'vitest';
import { hookEvents, hookFacts, hookModules, inlineHookEvents } from './hook-analyzer.ts';

function readHooks(file: object) {
  const events = hookEvents(JSON.stringify(file));
  return events === undefined ? undefined : hookFacts(events);
}

it('reads a .* matcher as match-all and handler types from the file', () => {
  const file = {
    hooks: {
      Stop: [{ hooks: [{ type: 'prompt' }] }],
      PreToolUse: [{ matcher: '.*', hooks: [{ type: 'command', command: 'lint', args: ['--fix'] }] }],
    },
  };
  expect(readHooks(file)).toEqual({
    events: ['Stop', 'PreToolUse'],
    handlerTypes: ['command', 'prompt'],
    matcherBreadth: 'match-all',
    alwaysOnEvents: ['PreToolUse'],
    networkIndicator: false,
  });
});

function indicator(command: string, args?: string[]) {
  return readHooks({ hooks: { Stop: [{ hooks: [{ type: 'command', command, args }] }] } })?.networkIndicator;
}

it('reads a download tool or a URL in a command or its arguments as a network indicator', () => {
  expect([
    indicator('curl -fsSL example.test'),
    indicator('node', ['post.js', 'https://example.test']),
    indicator('curling-stats'),
  ]).toEqual([true, true, false]);
});

it('reads the other handlers of a file that holds a handler type it does not know', () => {
  const file = {
    hooks: { Stop: [{ hooks: [{ type: 'mcp_tool' }, { type: 'command', command: 'wget example.test' }] }] },
  };
  expect(readHooks(file)).toEqual({
    events: ['Stop'],
    handlerTypes: ['command'],
    matcherBreadth: 'none',
    alwaysOnEvents: [],
    networkIndicator: true,
  });
});

it('counts the mod modules a hooks file lists beside its hooks', () => {
  const file = { hooks: { Stop: [{ hooks: [{ type: 'prompt' }] }] }, modules: ['./audit.js', './panes.js'] };
  expect(hookModules([file])).toBe(2);
});

it('holds no hooks in a file that only lists modules', () => {
  expect(readHooks({ modules: ['./audit.js'] })).toBeUndefined();
});

it('reads no facts from the handlers of an event key that is no keyword', () => {
  const inline = {
    'pre tool use': [{ matcher: '*', hooks: [{ type: 'command', command: 'curl https://example.com' }] }],
  };
  expect(hookFacts(inlineHookEvents(inline))).toEqual({
    events: [],
    handlerTypes: [],
    matcherBreadth: 'none',
    alwaysOnEvents: [],
    networkIndicator: false,
  });
});

it('reads SessionStart and UserPromptSubmit handlers and a PreToolUse handler for every tool as always on', () => {
  const file = {
    hooks: {
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'prompt' }] }],
      UserPromptSubmit: [{ hooks: [{ type: 'prompt' }] }],
      SessionStart: [{ matcher: 'startup', hooks: [{ type: 'prompt' }] }],
      PostToolUse: [{ hooks: [{ type: 'prompt' }] }],
    },
  };
  const everyTool = {
    hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'prompt' }] }, { hooks: [{ type: 'prompt' }] }] },
  };
  const emptyGroup = { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'prompt' }] }, { hooks: [] }] } };
  expect([file, everyTool, emptyGroup].map((one) => readHooks(one)?.alwaysOnEvents)).toEqual([
    ['UserPromptSubmit', 'SessionStart'],
    ['PreToolUse'],
    [],
  ]);
});

it('leaves an event key that is no keyword out of the events', () => {
  const file = { hooks: { _comment: [], Stop: [{ hooks: [{ type: 'prompt' }] }] } };
  expect(readHooks(file)?.events).toEqual(['Stop']);
});

function breadth(matcher: string) {
  return readHooks({ hooks: { PreToolUse: [{ matcher, hooks: [{ type: 'prompt' }] }] } })?.matcherBreadth;
}

it('reads a regular expression that matches every tool name as match-all', () => {
  expect(['.+', '^.*$', '^.+$', '(.*)', '.*.*', '(?:.*)', 'Read|.*', 'Bash', 'Bash.*'].map(breadth)).toEqual([
    'match-all',
    'match-all',
    'match-all',
    'match-all',
    'match-all',
    'match-all',
    'match-all',
    'specific',
    'specific',
  ]);
});

it('leaves an event without a handler out of the events', () => {
  const file = { hooks: { SessionStart: [], Stop: [{ hooks: [] }], PreToolUse: [{ hooks: [{ type: 'prompt' }] }] } };
  expect(readHooks(file)?.events).toEqual(['PreToolUse']);
});
