import { expect, it } from 'vitest';
import { analyzeHooks, hookFacts, inlineHookEvents } from './hook-analyzer.ts';

it('reads a .* matcher as match-all and a command with args as exec', () => {
  const file = {
    hooks: {
      Stop: [{ hooks: [{ type: 'prompt' }] }],
      PreToolUse: [{ matcher: '.*', hooks: [{ type: 'command', command: 'lint', args: ['--fix'] }] }],
    },
  };
  expect(analyzeHooks(JSON.stringify(file))).toEqual({
    events: ['Stop', 'PreToolUse'],
    handlerTypes: ['command', 'prompt'],
    commandForms: ['exec'],
    matcherBreadth: 'match-all',
    networkIndicator: false,
    modules: 0,
  });
});

function indicator(command: string, args?: string[]) {
  return analyzeHooks(JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command, args }] }] } }))
    ?.networkIndicator;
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
  expect(analyzeHooks(JSON.stringify(file))).toEqual({
    events: ['Stop'],
    handlerTypes: ['command'],
    commandForms: ['shell'],
    matcherBreadth: 'none',
    networkIndicator: true,
    modules: 0,
  });
});

it('counts the mod modules a hooks file lists beside its hooks', () => {
  const file = { hooks: { Stop: [{ hooks: [{ type: 'prompt' }] }] }, modules: ['./audit.js', './panes.js'] };
  expect(analyzeHooks(JSON.stringify(file))?.modules).toBe(2);
});

it('holds no hooks in a file that only lists modules', () => {
  expect(analyzeHooks(JSON.stringify({ modules: ['./audit.js'] }))).toBeUndefined();
});

it('reads no facts from the handlers of an event key that is no keyword', () => {
  const inline = {
    'pre tool use': [{ matcher: '*', hooks: [{ type: 'command', command: 'curl https://example.com' }] }],
  };
  expect(hookFacts(inlineHookEvents(inline))).toEqual({
    events: [],
    handlerTypes: [],
    commandForms: [],
    matcherBreadth: 'none',
    networkIndicator: false,
  });
});

it('leaves an event key that is no keyword out of the events', () => {
  const file = { hooks: { _comment: [], Stop: [{ hooks: [{ type: 'prompt' }] }] } };
  expect(analyzeHooks(JSON.stringify(file))?.events).toEqual(['Stop']);
});

function breadth(matcher: string) {
  return analyzeHooks(JSON.stringify({ hooks: { PreToolUse: [{ matcher, hooks: [{ type: 'prompt' }] }] } }))
    ?.matcherBreadth;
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
  expect(analyzeHooks(JSON.stringify(file))?.events).toEqual(['PreToolUse']);
});
