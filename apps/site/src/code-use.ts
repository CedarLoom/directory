import type { CodeUse, ExtensionPoint, Flag, ItemRecord } from './data-types.ts';

/** The flags the collector raises for code an item ships or runs: scripts, hooks, executables, commands and piped installs. */
const codeFlags: ReadonlySet<Flag> = new Set<Flag>([
  'scripts-present',
  'hook-shell-command',
  'hook-http',
  'mod-module',
  'workflow-code',
  'bin-executables',
  'monitor-background-command',
  'lsp-server-command',
  'mcp-headers-helper',
  'install-command-source',
  'pipe-to-shell',
]);

/** The extension points whose entries are programs that CedarLoom runs. */
const runningPoints: readonly ExtensionPoint[] = ['commands', 'actions', 'checks', 'providers'];

/**
 * Whether an item runs code, read from its flags, a plugin's MCP servers and an extension's contributions.
 * `no-code-found` claims only that no signal was raised: a skill's code outside its scripts folder is not counted.
 * A plugin with skills or commands and no such signal is `unknown`, as the scripts of its skills are not read, and its
 * commands only for piped installs.
 */
export function codeUse(record: ItemRecord): CodeUse {
  if (record.flags.some((flag) => codeFlags.has(flag))) return 'runs-code';
  // An extension without programs of its own may still bring agent plugins, which the collector does not read.
  if (record.kind === 'extension')
    return runningPoints.some((point) => (record.contributions[point] ?? 0) > 0) ? 'runs-code' : 'unknown';
  if (record.kind !== 'plugin') return 'no-code-found';
  const { mcpServersByTransport, skills, commands } = record.components;
  if (Object.values(mcpServersByTransport).some((count) => count > 0)) return 'runs-code';
  return skills + commands > 0 ? 'unknown' : 'no-code-found';
}

/** The code use of each item, by `kind/id`. */
export function codeUses(records: readonly ItemRecord[]): Record<string, CodeUse> {
  return Object.fromEntries(records.map((record) => [`${record.kind}/${record.id}`, codeUse(record)]));
}
