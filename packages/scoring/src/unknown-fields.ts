import type { Frontmatter } from './frontmatter.ts';

// `SKILL_KEYS` of plugins/cedarloom/lint.mts in CedarLoom/cedarloom: https://code.claude.com/docs/en/skills#frontmatter-reference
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

// `AGENT_KEYS` and `PLUGIN_IGNORED` of the same file: https://code.claude.com/docs/en/sub-agents#frontmatter-reference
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

/** The frontmatter keys of a skill or command file, or of an agent file, that neither Claude Code nor Agent Skills reads. */
export function unknownFields({ fields }: Frontmatter, format: 'skill' | 'agent'): string[] {
  const known = format === 'agent' ? agentKeys : skillKeys;
  return [...fields.keys()].filter((key) => !known.has(key));
}

// https://code.claude.com/docs/en/plugins-reference#fields, with the top-level `themes` and `monitors` that still load.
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
