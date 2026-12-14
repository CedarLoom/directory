import { toolNames } from '@directory/scoring';

type ToolClass = 'read' | 'write' | 'bash' | 'web' | 'mcp' | 'agent' | 'other';

const order: readonly ToolClass[] = ['read', 'write', 'bash', 'web', 'mcp', 'agent', 'other'];

// A Map, so a name such as `constructor` reads no inherited property.
const classes: ReadonlyMap<string, ToolClass> = new Map([
  ['Read', 'read'],
  ['Grep', 'read'],
  ['Glob', 'read'],
  ['LS', 'read'],
  ['NotebookRead', 'read'],
  ['Write', 'write'],
  ['Edit', 'write'],
  ['MultiEdit', 'write'],
  ['NotebookEdit', 'write'],
  ['Bash', 'bash'],
  ['WebFetch', 'web'],
  ['WebSearch', 'web'],
  ['Task', 'agent'],
  ['Agent', 'agent'],
]);

/** The classes of the tools an `allowed-tools` or `tools` field names, in a fixed order. */
export function toolClasses(value: string | string[] | undefined): ToolClass[] {
  const found = new Set<ToolClass>(
    toolNames(value).map((name) => (name.startsWith('mcp__') ? 'mcp' : (classes.get(name) ?? 'other'))),
  );
  return order.filter((toolClass) => found.has(toolClass));
}

/** The classes of any of the lists, in the fixed order. */
export function classUnion(lists: readonly (readonly ToolClass[])[]): ToolClass[] {
  return order.filter((toolClass) => lists.some((list) => list.includes(toolClass)));
}

// A bare or quoted `Bash`, `Bash()`, `Bash(*)` or `Bash(*:*)` allows every command; `Bash(git diff:*)` limits it.
// The brackets delimit a flow list over several lines, which reads as one text.
const anyBash = /(?:^|[\s,[])(["']?)Bash(?:\((?:\*(?::\*)?)?\))?\1(?=[\s,\]]|$)/;

/** The `allowed-tools` or `tools` field allows Bash without a rule. */
export function unrestrictedBash(value: string | string[] | undefined): boolean {
  return anyBash.test(Array.isArray(value) ? value.join(',') : (value ?? ''));
}
