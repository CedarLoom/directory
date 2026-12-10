import type { Frontmatter } from './frontmatter.ts';

// The key lists follow `SKILL_KEYS`, `AGENT_KEYS` and `PLUGIN_IGNORED` of plugins/cedarloom/lint.mts in CedarLoom/cedarloom,
// which take them from https://code.claude.com/docs/en/skills#frontmatter-reference and
// https://code.claude.com/docs/en/sub-agents#frontmatter-reference.

// The keys Claude Code reads in a skill's front matter, with those of the Agent Skills format; a command file shares them.
const skillKeys: ReadonlySet<string> = new Set([
  'name',
  'description',
  'when_to_use',
  'argument-hint',
  'arguments',
  'disable-model-invocation',
  'user-invocable',
  'allowed-tools',
  'disallowed-tools',
  'model',
  'effort',
  'context',
  'agent',
  'background',
  'hooks',
  'paths',
  'shell',
  'metadata',
  'license',
  'compatibility',
]);

// The keys Claude Code reads in an agent's front matter; a plugin's agent ignores some of them, but they are known keys.
const agentKeys: ReadonlySet<string> = new Set([
  'name',
  'description',
  'tools',
  'disallowedTools',
  'model',
  'permissionMode',
  'maxTurns',
  'autoCompactWindow',
  'skills',
  'mcpServers',
  'hooks',
  'memory',
  'background',
  'omitClaudeMd',
  'effort',
  'isolation',
  'color',
  'initialPrompt',
  'experimental',
]);

/**
 * The front matter keys of a skill or command file, or of an agent file, that Claude Code and the Agent Skills format do
 * not read, which they ignore without a word.
 */
export function unknownFields({ fields }: Frontmatter, format: 'skill' | 'agent'): string[] {
  const known = format === 'agent' ? agentKeys : skillKeys;
  return [...fields.keys()].filter((key) => !known.has(key));
}

// The top-level keys of plugin.json from https://code.claude.com/docs/en/plugins-reference#fields, with the top-level
// `themes` and `monitors` that still load, and `optionalDependencies`, which the Directory reads as a stated requirement.
const manifestKeys: ReadonlySet<string> = new Set([
  '$schema',
  'name',
  'displayName',
  'version',
  'description',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'metadata',
  'icon',
  'documentationUrl',
  'supportUrl',
  'privacyPolicyUrl',
  'termsOfServiceUrl',
  'defaultEnabled',
  'engines',
  'dependencies',
  'optionalDependencies',
  'network',
  'userConfig',
  'types',
  'channels',
  'skills',
  'commands',
  'agents',
  'hooks',
  'mcpServers',
  'lspServers',
  'outputStyles',
  'workflows',
  'experimental',
  'themes',
  'monitors',
]);

/** The top-level keys of a plugin.json object that Claude Code strips when it loads the plugin. */
export function unknownManifestKeys(manifest: object): string[] {
  return Object.keys(manifest).filter((key) => !manifestKeys.has(key));
}
