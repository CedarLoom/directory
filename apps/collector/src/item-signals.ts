import { listedOfficially, type Pin, type SourceKind } from '@directory/contracts';
import {
  componentShares,
  type ComponentText,
  listingTokens,
  namesDatedModel,
  type pluginFileSignals,
  readFrontmatter,
  pickingText,
  readMinutes,
  readmeSignals,
  type Scorable,
  type skillFileSignals,
} from '@directory/scoring';
import type { HookFacts } from './hook-analyzer.ts';
import { type Flagged, lineFlags, type SkillFile } from './skill-safety.ts';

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

/**
 * An instruction file with the front matter format of a skill or command file or of an agent file; a command given inline
 * has none. A command entry of the manifest may give the command's description.
 */
export type InstructionFile = SkillFile & { format?: 'skill' | 'agent'; description?: string | undefined };

/** What the checks of instruction text found: the text checks of the whole text and the first line of each line check. */
export interface InstructionChecks {
  hiddenUnicode: boolean;
  pipeToShell: boolean;
  permissionBypass: boolean;
  /** A front matter field that Claude Code does not read. */
  unknownFields: boolean;
  /** A link to a file that the file's folder does not ship. */
  missingFiles: boolean;
  /** A tool in `allowed-tools` or `tools` that no host defines. */
  unknownTools: boolean;
  /** A front matter key or an instruction line given twice. */
  duplicateInstructions: boolean;
  /** A model id that its provider no longer serves. */
  retiredModel: boolean;
  findings: readonly Flagged[];
}

/** The labels of a file's references, tools and instructions, in the order of the flag list. */
function fileLabels(checks: InstructionChecks) {
  return [
    ['missing-file', checks.missingFiles],
    ['unknown-tool', checks.unknownTools],
    ['duplicate-instruction', checks.duplicateInstructions],
    ['retired-model', checks.retiredModel],
  ] as const;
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
    words: number;
    scriptLines: number;
    allowedTools: readonly string[];
  },
  fileSignals: ReturnType<typeof skillFileSignals>,
): Assessment {
  return {
    signals: {
      ...fileSignals,
      // Missing data earns nothing: the skills.sh count replaces it once its page is read.
      installs: 0,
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
      ...fileLabels(facts),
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
  /** Whether orca-plugin.json of a plugin only Orca runs contributes an entry or names a worker. */
  orca?: { contributes: boolean } | undefined;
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
  /** The plugin's skill, agent and command files, and whether every one was read: none left out by a cap or a failed read. */
  instructions: { files: readonly InstructionFile[]; complete: boolean };
  source: { kind: SourceKind; pin: Pin };
  listedIn: readonly string[];
  /** The README of the plugin's folder, else of its repository's root. */
  readme?: string | undefined;
}

const sum = (counts: Readonly<Record<string, number>>): number =>
  Object.values(counts).reduce((total, count) => total + count, 0);

/** The tokens of the names and descriptions the host lists in every turn for the plugin's skill, agent and command files. */
const pluginListingTokens = (files: readonly InstructionFile[]): number =>
  files.reduce((total, { text, format }) => total + listingTokens(readFrontmatter(text), format ?? 'skill'), 0);

/** Each skill, agent and command file of a plugin as the content signals read it. */
const componentTexts = (files: readonly InstructionFile[]): ComponentText[] =>
  files.map(({ path, text, format, description }) => {
    const frontmatter = readFrontmatter(text);
    return {
      component: componentOf(path, format),
      description: description ?? pickingText(frontmatter),
      body: frontmatter.body,
    };
  });

function componentOf(path: string, format: InstructionFile['format']): ComponentText['component'] {
  if (format === 'agent') return 'agent';
  return /(?:^|\/)SKILL\.md$/.test(path) ? 'skill' : 'command';
}

/** The shares of described and exemplified component files, none while a file went unread, as it could lower either. */
function componentSharesOf({ instructions, readme }: Pick<PluginFacts, 'instructions' | 'readme'>) {
  return instructions.complete
    ? componentShares(componentTexts(instructions.files), readme)
    : { componentWhenShare: 0, componentExampleShare: 0 };
}

/** A plugin without a counted component, a mod module, a theme or a workflow is empty. */
function holdsComponents({ components, themesOrWorkflows, modules }: PluginFacts): boolean {
  return (
    themesOrWorkflows ||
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
      modules,
    ].some((count) => count > 0)
  );
}

/**
 * The signals of what an agent lists for the plugin. No agent lists the files of a plugin only Orca runs, so none of
 * them count and only its manifest's contributions make it hold components.
 */
function listingSignals(facts: PluginFacts) {
  const { orca, components } = facts;
  const listed = orca === undefined ? facts.instructions : { files: [], complete: true };
  const hasComponents = orca === undefined ? holdsComponents(facts) : orca.contributes;
  return {
    // Measured only from every instruction file of a plugin with components, as an unread file could change either.
    instructionsRead: listed.complete && hasComponents,
    listingTokens: pluginListingTokens(listed.files),
    alwaysOnComponents: orca === undefined ? components.skills + components.agents + components.commands : 0,
    hasComponents,
    ...componentSharesOf({ instructions: listed, readme: facts.readme }),
  };
}

export function pluginAssessment(facts: PluginFacts, fileSignals: ReturnType<typeof pluginFileSignals>): Assessment {
  const { components, hooks } = facts;
  const { http = 0, sse = 0 } = components.mcpServersByTransport;
  return {
    signals: {
      ...fileSignals,
      noRootClaudeMd: !facts.rootClaudeMd,
      noDatedModels: !facts.instructions.files.some(({ text }) => namesDatedModel(text)),
      ...listingSignals(facts),
      hasEvals: facts.hasEvals,
      listedOfficialMarketplace: listedOfficially(facts.listedIn),
      ...readmeSignals(facts.readme),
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
      ...fileLabels(facts.instructionChecks),
    ]),
  };
}
