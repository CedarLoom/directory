import type { CodeUse, Flag, ItemRecord } from './data-types.ts';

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

/**
 * Whether an item runs code, read from its flags and MCP servers.
 * `no-code-found` claims only that no signal was raised: a skill's code outside its scripts folder is not counted.
 * A plugin with skills or commands and no such signal is `unknown`, as the scripts of its skills are not read, and its
 * commands only for piped installs.
 */
export function codeUse(record: ItemRecord): CodeUse {
  if (record.kind === 'mcp-server' || record.flags.some((flag) => codeFlags.has(flag))) return 'runs-code';
  if (record.kind !== 'plugin') return 'no-code-found';
  const { mcpServersByTransport, skills, commands } = record.components;
  if (Object.values(mcpServersByTransport).some((count) => count > 0)) return 'runs-code';
  return skills + commands > 0 ? 'unknown' : 'no-code-found';
}

/** The code use of each item, by `kind/id`. */
export function codeUses(records: readonly ItemRecord[]): Record<string, CodeUse> {
  return Object.fromEntries(records.map((record) => [`${record.kind}/${record.id}`, codeUse(record)]));
}
