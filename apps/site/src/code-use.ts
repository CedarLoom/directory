import type { CodeUse, Flag, ItemRecord } from './data-types.ts';

/** The flags the collector raises for code an item ships or runs: scripts, hooks, executables and commands. */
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
]);

// A prompt or agent hook hands text to a model; a command or HTTP hook runs code here or at its endpoint.
const isCodeHandler = (type: string) => type === 'command' || type === 'http';

/**
 * Whether an item runs code, read from its flags and MCP servers; undefined for a catalog, which only lists plugins.
 * A plugin with skills or commands and no such signal is `unknown`, as the scripts of its skills and the shell lines of
 * its commands are not read.
 */
export function codeUse(record: ItemRecord): CodeUse | undefined {
  if (record.kind === 'marketplace') return undefined;
  if (record.kind === 'mcp-server' || record.flags.some((flag) => codeFlags.has(flag))) return 'runs-code';
  if (record.kind === 'hook') return record.handlerTypes.some(isCodeHandler) ? 'runs-code' : 'instructions-only';
  if (record.kind !== 'plugin') return 'instructions-only';
  const { mcpServersByTransport, skills, commands } = record.components;
  if (Object.values(mcpServersByTransport).some((count) => count > 0)) return 'runs-code';
  return skills + commands > 0 ? 'unknown' : 'instructions-only';
}

/** The code use of each item that has one, by `kind/id`. */
export function codeUses(records: readonly ItemRecord[]): Record<string, CodeUse> {
  const uses: Record<string, CodeUse> = {};
  for (const record of records) {
    const use = codeUse(record);
    if (use !== undefined) uses[`${record.kind}/${record.id}`] = use;
  }
  return uses;
}
