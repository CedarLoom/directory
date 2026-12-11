import { officialMarketplace, type Pin, type SourceKind } from '@directory/contracts';
import { type pluginFileSignals, readMinutes, type Scorable, type skillFileSignals } from '@directory/scoring';
import type { HookFacts } from './hook-analyzer.ts';
import type { McpServerFacts } from './mcp-server-analyzer.ts';
import { type Flagged, lineFlags } from './skill-safety.ts';

type Flag = Scorable['flags'][number];

/** The signals a rubric scores and the flags raised, in the order of the flag list. */
export interface Assessment {
  signals: Record<string, number | boolean>;
  flags: Flag[];
}

function raised(checks: readonly (readonly [Flag, boolean])[]): Flag[] {
  return checks.filter(([, on]) => on).map(([flag]) => flag);
}

/** The flags the checks of a skill's instruction text raise, which a plugin's skill, agent and command files raise too. */
export const instructionFlags = ['hidden-unicode', 'pipe-to-shell', 'permission-bypass', ...lineFlags] as const;

/** What the checks of instruction text found: the text checks of the whole text and the first line of each line check. */
export interface InstructionChecks {
  hiddenUnicode: boolean;
  pipeToShell: boolean;
  permissionBypass: boolean;
  /** A front matter field that Claude Code does not read. */
  unknownFields: boolean;
  findings: readonly Flagged[];
}

function instructionChecks(checks: InstructionChecks) {
  return [
    ['hidden-unicode', checks.hiddenUnicode],
    ['pipe-to-shell', checks.pipeToShell],
    ['permission-bypass', checks.permissionBypass],
    ...lineFlags.map((flag) => [flag, checks.findings.some((found) => found.flag === flag)] as const),
  ] as const;
}

export function skillAssessment(
  facts: InstructionChecks & {
    scripts: number;
    tests: boolean;
    unrestrictedBash: boolean;
    highStakes: boolean;
    missingFiles: boolean;
    words: number;
    scriptLines: number;
    allowedTools: readonly string[];
  },
  fileSignals: ReturnType<typeof skillFileSignals>,
): Assessment {
  return {
    signals: {
      ...fileSignals,
      testsShipped: facts.tests,
      readMinutes: readMinutes(facts),
      toolClasses: facts.allowedTools.length,
    },
    flags: raised([
      ['scripts-present', facts.scripts > 0],
      ['allowed-tools-unrestricted-bash', facts.unrestrictedBash],
      ...instructionChecks(facts),
      ['high-stakes', facts.highStakes],
      ['unknown-frontmatter-field', facts.unknownFields],
      ['missing-file', facts.missingFiles],
    ]),
  };
}

/** The hook flags raised by any of the hook configurations. */
function hookFlags(configs: readonly HookFacts[]) {
  return [
    ['hook-shell-command', configs.some(({ handlerTypes }) => handlerTypes.includes('command'))],
    ['hook-session-start', configs.some(({ events }) => events.includes('SessionStart'))],
    ['hook-match-all', configs.some(({ matcherBreadth }) => matcherBreadth === 'match-all')],
    ['hook-http', configs.some(({ handlerTypes }) => handlerTypes.includes('http'))],
  ] as const;
}

export interface PluginFacts {
  rootClaudeMd: boolean;
  components: {
    skills: number;
    agents: number;
    commands: number;
    hooksByEvent: Readonly<Record<string, number>>;
    mcpServersByTransport: Partial<Record<'stdio' | 'http' | 'sse', number>>;
    lspServers: number;
    outputStyles: number;
    monitors: number;
    binFiles: number;
  };
  /** The mod modules the hooks configurations list. */
  modules: number;
  /** The plugin holds theme or workflow files, which the counts leave out. */
  themesOrWorkflows: boolean;
  /** A workflow location holds a `.js` file, which Claude Code runs as code. */
  workflowCode: boolean;
  hasEvals: boolean;
  /** The facts of each hook configuration: hooks/hooks.json and hooks inline in plugin.json. */
  hooks: readonly HookFacts[];
  mcpUnpinnedPackage: boolean;
  mcpSecretsRequired: boolean;
  /** A remote MCP server runs a local command for its headers. */
  mcpHeadersHelper: boolean;
  /** The checks of the text of the plugin's skill, agent and command files. */
  instructionChecks: InstructionChecks;
  /** plugin.json has a top-level key that Claude Code strips. */
  unknownManifestKeys: boolean;
  source: { kind: SourceKind; pin: Pin };
  listedIn: readonly string[];
}

const sum = (counts: Readonly<Record<string, number>>): number =>
  Object.values(counts).reduce((total, count) => total + count, 0);

export function pluginAssessment(facts: PluginFacts, fileSignals: ReturnType<typeof pluginFileSignals>): Assessment {
  const { components, hooks } = facts;
  const { http = 0, sse = 0 } = components.mcpServersByTransport;
  return {
    signals: {
      ...fileSignals,
      noRootClaudeMd: !facts.rootClaudeMd,
      alwaysOnComponents: components.skills + components.agents + components.commands,
      // A plugin without a counted component, a mod module, a theme or a workflow is empty.
      hasComponents:
        facts.themesOrWorkflows ||
        [
          components.skills,
          components.agents,
          components.commands,
          sum(components.hooksByEvent),
          sum(components.mcpServersByTransport),
          components.lspServers,
          components.outputStyles,
          components.monitors,
          components.binFiles,
          facts.modules,
        ].some((count) => count > 0),
      hasEvals: facts.hasEvals,
      listedOfficialMarketplace: facts.listedIn.includes(officialMarketplace),
    },
    flags: raised([
      ...hookFlags(hooks),
      ['monitor-background-command', components.monitors > 0],
      ['lsp-server-command', components.lspServers > 0],
      ['mod-module', facts.modules > 0],
      ['workflow-code', facts.workflowCode],
      ['bin-executables', components.binFiles > 0],
      ['network-indicator', hooks.some(({ networkIndicator }) => networkIndicator)],
      ['mcp-stdio-unpinned-package', facts.mcpUnpinnedPackage],
      ['mcp-remote', http + sse > 0],
      ['mcp-secrets-required', facts.mcpSecretsRequired],
      ['mcp-headers-helper', facts.mcpHeadersHelper],
      ...instructionChecks(facts.instructionChecks),
      ['install-command-source', facts.source.kind === 'command'],
      ['unpinned-source', facts.source.pin === 'none'],
      ['unknown-frontmatter-field', facts.instructionChecks.unknownFields],
      ['unknown-manifest-key', facts.unknownManifestKeys],
    ]),
  };
}

export function mcpServerAssessment(server: McpServerFacts, name: string, owner: string): Assessment {
  return {
    signals: {
      transportDeclared: server.transports.length > 0,
      versionPinned: server.versionPinned,
      versionLabel: server.version !== undefined,
      registryActive: server.registryStatus === 'active',
      // A GitHub-verified namespace names the repository's owner.
      namespaceMatches: name.toLowerCase().startsWith(`io.github.${owner.toLowerCase()}/`),
    },
    flags: raised([
      ['mcp-stdio-unpinned-package', server.transports.includes('stdio') && !server.versionPinned],
      ['mcp-remote', server.remoteHosts > 0],
      ['mcp-secrets-required', server.requiredSecrets > 0],
    ]),
  };
}
