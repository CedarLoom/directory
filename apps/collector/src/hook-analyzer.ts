import { keyword } from '@directory/contracts';
import { z } from 'zod';
import { jsonText } from './json-text.ts';

const handlerTypes = ['command', 'http', 'prompt', 'agent'] as const;
// Upstream files carry more keys than these; only the keys a fact needs are read, the rest is stripped.
// A handler type not listed above is read but left out of the facts, so it cannot hide the file's other handlers.
const handler = z.object({ type: z.string(), command: z.unknown().optional(), args: z.unknown().optional() });
const group = z.object({ matcher: z.string().optional(), hooks: z.array(handler) });
const events = z.record(z.string(), z.array(group));
const hooksFile = z.object({ hooks: events.optional() });
// A mod lists the code modules Claude Code loads from the hooks file.
const modulesFile = z.object({ modules: z.array(z.string()).optional() });
// `hooks` in plugin.json holds the same object as a hooks file, or the events directly.
const inlineHooks = z.union([z.object({ hooks: events }), events.transform((hooks) => ({ hooks }))]);

export interface HookFacts {
  events: string[];
  handlerTypes: (typeof handlerTypes)[number][];
  matcherBreadth: 'match-all' | 'specific' | 'none';
  /** The events among SessionStart, UserPromptSubmit and PreToolUse on which a handler runs every time, in file order. */
  alwaysOnEvents: string[];
  /** A command or its arguments name a download tool or a URL; scored as a flag, not stored as a fact. */
  networkIndicator: boolean;
}

// A command that fetches or posts over the network; `\b` keeps names such as `curling` out.
const networkCommand = /\b(?:curl|wget|Invoke-WebRequest)\b|https?:\/\//i;

// On these events a group without a matcher runs for every tool.
const toolEvents: ReadonlySet<string> = new Set([
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'PermissionRequest',
]);

// A matcher is a regular expression, which no check classifies in full: an alternative of wildcards only, such as `.*`,
// `(?:.+)` or `^.*.*$`, matches every tool name.
function wildcardOnly(matcher: string): boolean {
  return (
    matcher === '*' ||
    matcher
      .replaceAll(/\(\?:|[()^$]/g, '')
      .split('|')
      .some((alternative) => /^[.*+?]+$/.test(alternative) && /\.[*+]/.test(alternative))
  );
}

type Group = z.infer<typeof group>;
export type HookEvents = z.infer<typeof events>;

const matchesAll = ([event, { matcher }]: readonly [string, Group]) =>
  (matcher !== undefined && wildcardOnly(matcher)) ||
  ((matcher === undefined || matcher === '') && toolEvents.has(event));

// A handler on these events runs at each session start or prompt, whatever its matcher, which only picks the source.
const everyTurnEvents: ReadonlySet<string> = new Set(['SessionStart', 'UserPromptSubmit']);

/** The events of the groups that run every time: each SessionStart and UserPromptSubmit group, a PreToolUse one for every tool. */
function alwaysOnEvents(groups: readonly (readonly [string, Group])[]): string[] {
  const running = groups.flatMap((entry) => {
    if (entry[1].hooks.length === 0) return [];
    const [event] = entry;
    return everyTurnEvents.has(event) || (event === 'PreToolUse' && matchesAll(entry)) ? [event] : [];
  });
  return [...new Set(running)];
}

function matcherBreadth(groups: readonly (readonly [string, Group])[]): HookFacts['matcherBreadth'] {
  if (groups.some(matchesAll)) return 'match-all';
  return groups.some(([, { matcher }]) => matcher !== undefined && matcher !== '') ? 'specific' : 'none';
}

/** The events of a hooks file; a file without a `hooks` object, such as one that only lists modules, holds no hooks. */
export function hookEvents(text: string): HookEvents | undefined {
  return jsonText.pipe(hooksFile).parse(text).hooks;
}

/** The count of mod modules that hooks configurations, a hooks file and the `hooks` object of plugin.json, list. */
export function hookModules(configs: readonly unknown[]): number {
  return configs.reduce<number>(
    (sum, config) => sum + (config === undefined ? 0 : (modulesFile.parse(config).modules?.length ?? 0)),
    0,
  );
}

/** The events of the `hooks` value of plugin.json; a malformed value throws, as a malformed hooks file does. */
export function inlineHookEvents(value: unknown): HookEvents {
  return inlineHooks.parse(value).hooks;
}

/** The keyword events that hold a handler, with their groups; an event without a handler runs nothing. */
export function handledEvents(hooks: HookEvents): [string, Group[]][] {
  return Object.entries(hooks).filter(
    ([event, list]) => keyword.safeParse(event).success && list.some((entry) => entry.hooks.length > 0),
  );
}

export function hookFacts(hooks: HookEvents): HookFacts {
  const handled = handledEvents(hooks);
  const groups = handled.flatMap(([event, list]) => list.map((entry) => [event, entry] as const));
  const handlers = groups.flatMap(([, { hooks: list }]) => list);
  const commands = handlers.filter(({ type }) => type === 'command');
  const types = new Set(handlers.map(({ type }) => type));
  return {
    events: handled.map(([event]) => event),
    handlerTypes: handlerTypes.filter((type) => types.has(type)),
    matcherBreadth: matcherBreadth(groups),
    alwaysOnEvents: alwaysOnEvents(groups),
    networkIndicator: commands
      .flatMap(({ command, args }) => (Array.isArray(args) ? [command].concat(args) : [command]))
      .some((word) => typeof word === 'string' && networkCommand.test(word)),
  };
}
