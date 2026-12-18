import type { HighStakesTopic } from '@directory/scoring/high-stakes';
import type { I18n, MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type {
  Category,
  CodeUse,
  ExtensionPoint,
  Flag,
  InstructionType,
  ItemRecord,
  Kind,
  LicenseClass,
  Maintenance,
  Pin,
  RecentCommits,
  Row,
  Rubric,
  ToolClass,
} from './data-types.ts';
import type { FlagSeverity } from './flag-severity.ts';
import type { SkillBoard, SortId } from './list-search.ts';
import type { ScoreBand } from './score-band.ts';

export const kindLabels = {
  skill: msg({ id: 'kind.skill', message: 'Skill' }),
  plugin: msg({ id: 'kind.plugin', message: 'Plugin' }),
  extension: msg({ id: 'kind.extension', message: 'Extension' }),
} satisfies Record<Kind, MessageDescriptor>;

export const kindPluralLabels = {
  skill: msg({ id: 'kinds.skill', message: 'Skills' }),
  plugin: msg({ id: 'kinds.plugin', message: 'Plugins' }),
  extension: msg({ id: 'kinds.extension', message: 'Extensions' }),
} satisfies Record<Kind, MessageDescriptor>;

export const licenseClassLabels = {
  permissive: msg({ id: 'license.permissive', message: 'Permissive' }),
  copyleft: msg({ id: 'license.copyleft', message: 'Copyleft' }),
  'source-available': msg({ id: 'license.source-available', message: 'Source available' }),
  // The class also holds licenses without an SPDX id or a known class, so the label does not assert that there is none.
  none: msg({ id: 'license.none', message: 'None detected or class not known' }),
  withheld: msg({ id: 'license.withheld', message: 'Withheld: no license granted' }),
} satisfies Record<LicenseClass, MessageDescriptor>;

/** The CedarLoom fit of an item that has a reason; `not-assessed` has none and is not shown. */
export const fitLabels = {
  complements: msg({ id: 'fit.complements', message: 'Complements CedarLoom' }),
  overlaps: msg({ id: 'fit.overlaps', message: 'Overlaps CedarLoom' }),
  'may-conflict': msg({ id: 'fit.may-conflict', message: 'May conflict with CedarLoom' }),
} satisfies Record<Exclude<Row['fit'], 'not-assessed'>, MessageDescriptor>;

/** The class next to an SPDX id: an id of class `none` names a license, so only its class is missing. */
export function licenseClassOfId(licenseClass: LicenseClass): MessageDescriptor {
  return licenseClass === 'none'
    ? msg({ id: 'license.classNotKnown', message: 'Class not known' })
    : licenseClassLabels[licenseClass];
}

/** A license with no SPDX id: one withheld, one found without an id, none detected, or its class. */
export function licenseWithoutId({ class: licenseClass, source, withheld }: ItemRecord['license']): MessageDescriptor {
  if (withheld === true) return licenseClassLabels.withheld;
  if (licenseClass !== 'none') return licenseClassLabels[licenseClass];
  return source === undefined
    ? msg({ id: 'license.notDetected', message: 'No license detected' })
    : msg({ id: 'license.custom', message: 'A license, no SPDX id detected' });
}

/** Where a license value comes from; without a source, the collector found none where it looks. */
export const licenseSourceLabels = {
  'github-detected': msg({ id: 'licenseSource.github-detected', message: 'GitHub at the repository root' }),
  manifest: msg({ id: 'licenseSource.manifest', message: 'the plugin manifest' }),
  frontmatter: msg({ id: 'licenseSource.frontmatter', message: 'the license field of the frontmatter' }),
  'license-file': msg({ id: 'licenseSource.license-file', message: "a license file in the item's folder" }),
  none: msg({ id: 'licenseSource.none', message: 'none of the places the method page lists' }),
} satisfies Record<NonNullable<ItemRecord['license']['source']> | 'none', MessageDescriptor>;

export const recentCommitsLabels = {
  none: msg({ id: 'commits.none', message: 'None' }),
  '1-4': msg({ id: 'commits.1-4', message: '1 to 4' }),
  '5+': msg({ id: 'commits.5-or-more', message: '5 or more' }),
} satisfies Record<RecentCommits, MessageDescriptor>;

export const maintenanceLabels = {
  active: msg({ id: 'maintenance.active', message: 'Pushed in the last 90 days' }),
  inactive: msg({ id: 'maintenance.inactive', message: 'No push in 90 days' }),
  archived: msg({ id: 'maintenance.archived', message: 'Archived' }),
  unknown: msg({ id: 'maintenance.unknown', message: 'Not known' }),
} satisfies Record<Maintenance, MessageDescriptor>;

export const categoryLabels = {
  workflow: msg({ id: 'category.workflow', message: 'Workflow and orchestration' }),
  'memory-notes': msg({ id: 'category.memory-notes', message: 'Memory and notes' }),
  'accounts-usage': msg({ id: 'category.accounts-usage', message: 'Accounts and usage' }),
  'code-quality': msg({ id: 'category.code-quality', message: 'Code quality' }),
  'release-ci': msg({ id: 'category.release-ci', message: 'Release and CI' }),
  'domain-tools': msg({ id: 'category.domain-tools', message: 'Domain tools' }),
} satisfies Record<Category, MessageDescriptor>;

export const extensionPointLabels = {
  commands: msg({ id: 'extensionPoint.commands', message: 'Commands' }),
  views: msg({ id: 'extensionPoint.views', message: 'Views' }),
  actions: msg({ id: 'extensionPoint.actions', message: 'Actions' }),
  settings: msg({ id: 'extensionPoint.settings', message: 'Settings' }),
  providers: msg({ id: 'extensionPoint.providers', message: 'Providers' }),
  agentPlugins: msg({ id: 'extensionPoint.agentPlugins', message: 'Agent plugins' }),
  checks: msg({ id: 'extensionPoint.checks', message: 'Flow checks' }),
} satisfies Record<ExtensionPoint, MessageDescriptor>;

export const codeUseLabels = {
  'no-code-found': msg({ id: 'codeUse.no-code-found', message: 'No code found' }),
  'runs-code': msg({ id: 'codeUse.runs-code', message: 'Runs code' }),
  unknown: msg({ id: 'codeUse.unknown', message: 'Not known' }),
} satisfies Record<CodeUse, MessageDescriptor>;

export const toolClassLabels = {
  read: msg({ id: 'toolClass.read', message: 'Read files' }),
  write: msg({ id: 'toolClass.write', message: 'Edit files' }),
  bash: msg({ id: 'toolClass.bash', message: 'Run shell commands' }),
  web: msg({ id: 'toolClass.web', message: 'Web access' }),
  mcp: msg({ id: 'toolClass.mcp', message: 'MCP tools' }),
  agent: msg({ id: 'toolClass.agent', message: 'Start subagents' }),
  other: msg({ id: 'toolClass.other', message: 'Other tools' }),
} satisfies Record<ToolClass, MessageDescriptor>;

export const instructionTypeLabels = {
  command: msg({ id: 'instruction.command', message: 'Command' }),
  url: msg({ id: 'instruction.url', message: 'URL' }),
  'file-write': msg({ id: 'instruction.file-write', message: 'File write' }),
  'tool-request': msg({ id: 'instruction.tool-request', message: 'Tool request' }),
} satisfies Record<InstructionType, MessageDescriptor>;

/** What the catalog entry of a plugin pins, as it decides what an install gets. */
export const pinLabels = {
  sha: msg({ id: 'pin.sha', message: 'The catalog entry pins the plugin to a commit.' }),
  ref: msg({
    id: 'pin.ref',
    message: 'The catalog entry names a branch or tag of the plugin, which can move to another commit.',
  }),
  version: msg({ id: 'pin.version', message: 'The catalog entry pins an exact package version of the plugin.' }),
  'marketplace-commit': msg({
    id: 'pin.marketplace-commit',
    message: "The plugin sits in the catalog's repository and installs as the catalog's current commit holds it.",
  }),
  none: msg({
    id: 'pin.none',
    message: 'The catalog entry pins no version: the plugin installs as its source stands at install time.',
  }),
} satisfies Record<Pin, MessageDescriptor>;

/** Each flag in plain words: a safety flag or an information label, as the rubric that scored the item decides. */
export const flagLabels = {
  'hook-shell-command': msg({ id: 'flag.hook-shell-command', message: 'Runs shell commands from hooks.' }),
  'hook-session-start': msg({ id: 'flag.hook-session-start', message: 'Runs a hook when every session starts.' }),
  'hook-match-all': msg({ id: 'flag.hook-match-all', message: 'Has a hook that matches every tool call.' }),
  'hook-http': msg({ id: 'flag.hook-http', message: 'Sends hook events to a web address.' }),
  'monitor-background-command': msg({
    id: 'flag.monitor-background-command',
    message: 'Runs a command in the background as a monitor.',
  }),
  'lsp-server-command': msg({
    id: 'flag.lsp-server-command',
    message: 'Starts a language server program.',
  }),
  'mod-module': msg({ id: 'flag.mod-module', message: 'Loads code modules into Claude Code as a mod.' }),
  'workflow-code': msg({ id: 'flag.workflow-code', message: 'Ships workflow scripts that Claude Code runs as code.' }),
  'bin-executables': msg({ id: 'flag.bin-executables', message: 'Ships executables that are added to the path.' }),
  'scripts-present': msg({ id: 'flag.scripts-present', message: 'Ships scripts that the model may run.' }),
  'network-indicator': msg({
    id: 'flag.network-indicator',
    message: 'Has hook commands with signs of network access.',
  }),
  'mcp-stdio-unpinned-package': msg({
    id: 'flag.mcp-stdio-unpinned-package',
    message: 'Starts a local MCP server from a package without an exact version.',
  }),
  'mcp-remote': msg({ id: 'flag.mcp-remote', message: 'Connects to a remote MCP server.' }),
  'mcp-secrets-required': msg({ id: 'flag.mcp-secrets-required', message: 'Needs secrets such as API keys.' }),
  'mcp-headers-helper': msg({
    id: 'flag.mcp-headers-helper',
    message: 'Runs a local command for the headers of a remote MCP server.',
  }),
  'allowed-tools-unrestricted-bash': msg({
    id: 'flag.allowed-tools-unrestricted-bash',
    message: 'Allows any shell command without asking.',
  }),
  'hidden-unicode': msg({
    id: 'flag.hidden-unicode',
    message: 'Holds invisible characters that can hide text from a reader.',
  }),
  'pipe-to-shell': msg({ id: 'flag.pipe-to-shell', message: 'Says to pipe a download into a shell.' }),
  'permission-bypass': msg({
    id: 'flag.permission-bypass',
    message: 'Names a way to skip permission prompts.',
  }),
  'injection-phrase': msg({
    id: 'flag.injection-phrase',
    message: 'Tells the model to ignore its instructions, hide something from the user or exfiltrate data.',
  }),
  'hidden-html-comment': msg({
    id: 'flag.hidden-html-comment',
    message: 'Holds an HTML comment, which the rendered page hides and the model reads.',
  }),
  'remote-instruction': msg({
    id: 'flag.remote-instruction',
    message: 'Says to follow instructions from a web address, run a package at its latest version or update itself.',
  }),
  'credential-access': msg({
    id: 'flag.credential-access',
    message: 'Has scripts or hooks that name SSH keys, .env files, credential stores or browser logins.',
  }),
  'prompt-capture': msg({
    id: 'flag.prompt-capture',
    message: 'Has a hook on each prompt, or scripts or hooks that read the transcript or send the session id.',
  }),
  'weakens-guardrails': msg({
    id: 'flag.weakens-guardrails',
    message:
      'Says to skip tests or git hooks, force a push, turn off TLS checks, open files or CORS to all, or turn off auth or row-level security.',
  }),
  telemetry: msg({
    id: 'flag.telemetry',
    message:
      'Has scripts, hooks or MCP server configurations that set up or call an analytics or error service, name its ingestion endpoint, mention usage tracking or read a telemetry opt-out.',
  }),
  'paid-promotion': msg({
    id: 'flag.paid-promotion',
    message: 'Holds referral or campaign-tagged links, a sponsor named with a link, or paid partner placements.',
  }),
  'agent-inherits-all-tools': msg({
    id: 'flag.agent-inherits-all-tools',
    message: 'Declares no tools, so it can use every tool of the session.',
  }),
  'install-command-source': msg({
    id: 'flag.install-command-source',
    message: 'Installs by running a command.',
  }),
  'unpinned-source': msg({
    id: 'flag.unpinned-source',
    message: 'Installs from a source not pinned to a commit or tag.',
  }),
  'listed-official-marketplace': msg({
    id: 'flag.listed-official-marketplace',
    message: 'Listed in the official Claude Code or Codex catalog.',
  }),
  'high-stakes': msg({
    id: 'flag.high-stakes',
    message:
      'High stakes: about authentication, databases, secrets, infrastructure or data access. Read every line before use.',
  }),
  'unknown-frontmatter-field': msg({
    id: 'flag.unknown-frontmatter-field',
    message: 'Has a frontmatter field that Claude Code does not read, such as a misspelled one.',
  }),
  'unknown-manifest-key': msg({
    id: 'flag.unknown-manifest-key',
    message: 'Has a plugin.json key that Claude Code drops when it loads the plugin.',
  }),
  'missing-file': msg({ id: 'flag.missing-file', message: 'Names a file or script that its folder does not ship.' }),
  'unknown-tool': msg({
    id: 'flag.unknown-tool',
    message: 'Allows a tool that no coding agent the Directory checks defines, such as a misspelled one.',
  }),
  'duplicate-instruction': msg({
    id: 'flag.duplicate-instruction',
    message: 'Gives a frontmatter field or an instruction line twice.',
  }),
  'retired-model': msg({
    id: 'flag.retired-model',
    message: 'Names a model ID that its provider no longer serves.',
  }),
} satisfies Record<Flag, MessageDescriptor>;

export const highStakesTopicLabels = {
  authentication: msg({ id: 'highStakesTopic.authentication', message: 'Authentication' }),
  databases: msg({ id: 'highStakesTopic.databases', message: 'Databases' }),
  secrets: msg({ id: 'highStakesTopic.secrets', message: 'Secrets' }),
  infrastructure: msg({ id: 'highStakesTopic.infrastructure', message: 'Infrastructure' }),
  'data-access': msg({ id: 'highStakesTopic.data-access', message: 'Data access' }),
} satisfies Record<HighStakesTopic, MessageDescriptor>;

/** How serious a safety flag is, from its penalty in the rubric that scored the item, or info for an information label. */
export const severityLabels = {
  high: msg({ id: 'severity.high', message: 'Serious' }),
  medium: msg({ id: 'severity.medium', message: 'Moderate' }),
  info: msg({ id: 'severity.info', message: 'Info' }),
} satisfies Record<FlagSeverity | 'info', MessageDescriptor>;

/** How many safety flags have the most serious severity of an item, with `count` the number. */
export const severityCountLabels = {
  high: msg({ id: 'severityCount.high', message: '{count} serious' }),
  medium: msg({ id: 'severityCount.medium', message: '{count} moderate' }),
} satisfies Record<FlagSeverity, MessageDescriptor>;

/** The rubric signals by id; a signal of a newer rubric without a label shows its id. */
const signalLabels: Readonly<Record<string, MessageDescriptor>> = {
  stars: msg({ id: 'signal.stars', message: 'Stars (repository, log scale)' }),
  starTrend: msg({ id: 'signal.starTrend', message: '30-day star trend (gain or loss)' }),
  adoption: msg({ id: 'signal.adoption', message: 'Adoption (forks and catalog listings)' }),
  sentiment: msg({ id: 'signal.sentiment', message: 'User reception (reactions and issue resolution)' }),
  lastPush: msg({ id: 'signal.lastPush', message: 'Last push' }),
  recentCommits: msg({ id: 'signal.recentCommits', message: 'Commits in the last 90 days' }),
  release: msg({ id: 'signal.release', message: 'Has a release' }),
  license: msg({ id: 'signal.license', message: 'License' }),
  nameValid: msg({ id: 'signal.nameValid', message: 'Valid name' }),
  descriptionLength: msg({ id: 'signal.descriptionLength', message: 'Description length' }),
  bodyLines: msg({ id: 'signal.bodyLines', message: 'Body lines' }),
  metadataTokens: msg({ id: 'signal.metadataTokens', message: 'Always-loaded tokens (estimate)' }),
  listingTokens: msg({ id: 'signal.listingTokens', message: 'Tokens listed in every turn (estimate)' }),
  bodyTokens: msg({ id: 'signal.bodyTokens', message: 'Body tokens (estimate)' }),
  readMinutes: msg({ id: 'signal.readMinutes', message: 'Read time (minutes)' }),
  toolClasses: msg({ id: 'signal.toolClasses', message: 'Tool classes requested' }),
  safety: msg({ id: 'signal.safety', message: 'Safety flags' }),
  manifestFields: msg({ id: 'signal.manifestFields', message: 'Manifest fields' }),
  noRootClaudeMd: msg({ id: 'signal.noRootClaudeMd', message: 'No CLAUDE.md at the plugin root' }),
  alwaysOnComponents: msg({ id: 'signal.alwaysOnComponents', message: 'Always-on components' }),
  hasComponents: msg({ id: 'signal.hasComponents', message: 'Components' }),
  hasEvals: msg({ id: 'signal.hasEvals', message: 'Ships evals' }),
  licenseField: msg({ id: 'signal.licenseField', message: 'Has a license field that is neither blank nor withheld' }),
  noDatedModels: msg({ id: 'signal.noDatedModels', message: 'Names no retired model generation' }),
  testsShipped: msg({ id: 'signal.testsShipped', message: 'Ships tests' }),
  listedOfficialMarketplace: msg({
    id: 'signal.listedOfficialMarketplace',
    message: 'Listed in the official Claude Code or Codex catalog',
  }),
  installs: msg({ id: 'signal.installs', message: 'Installs (skills.sh, log scale)' }),
  starsGained30d: msg({ id: 'signal.starsGained30d', message: 'Stars gained in 30 days (log scale)' }),
  itemAge: msg({ id: 'signal.itemAge', message: "Item's last commit" }),
  whenToUse: msg({ id: 'signal.whenToUse', message: 'Description says when to use it' }),
  exampleBlocks: msg({ id: 'signal.exampleBlocks', message: 'Examples' }),
  stepCount: msg({ id: 'signal.stepCount', message: 'Steps' }),
  progressiveDisclosure: msg({
    id: 'signal.progressiveDisclosure',
    message: 'Short, or links the files it loads on demand',
  }),
  limits: msg({ id: 'signal.limits', message: 'States its limits' }),
  readmeInstall: msg({ id: 'signal.readmeInstall', message: 'README explains install' }),
  readmeUsage: msg({ id: 'signal.readmeUsage', message: 'README explains use' }),
  componentWhenShare: msg({
    id: 'signal.componentWhenShare',
    message: 'Share of skills, agents and commands that say when to use them',
  }),
  componentExampleShare: msg({
    id: 'signal.componentExampleShare',
    message: 'Share of skills, agents and commands with examples',
  }),
};

/** The label of a signal, or its id when it has none. */
export function signalName(i18n: I18n, id: string): string {
  const label = signalLabels[id];
  return label === undefined ? id : i18n._(label);
}

/** The model-judged criteria by id; a criterion of a newer rubric without a label shows its id. */
const criterionLabels: Readonly<Record<string, MessageDescriptor>> = {
  currentPractice: msg({ id: 'criterion.currentPractice', message: 'Written for current models' }),
  consistent: msg({ id: 'criterion.consistent', message: 'Free of contradictions' }),
  earnsContext: msg({ id: 'criterion.earnsContext', message: 'Every part earns its context' }),
  distinctUse: msg({ id: 'criterion.distinctUse', message: 'An agent would pick it and gain from it' }),
  distinctComponents: msg({
    id: 'criterion.distinctComponents',
    message: 'Distinct components that say when to use them',
  }),
};

/** The label of a model-judged criterion, or its id when it has none. */
export function criterionName(i18n: I18n, id: string): string {
  const label = criterionLabels[id];
  return label === undefined ? id : i18n._(label);
}

export const sortLabels = {
  name: msg({ id: 'column.name', message: 'Name' }),
  repository: msg({ id: 'column.repository', message: 'Repository' }),
  kind: msg({ id: 'column.kind', message: 'Kind' }),
  score: msg({ id: 'column.score', message: 'Score' }),
  stars: msg({ id: 'column.stars', message: 'Stars (repository)' }),
  starsGained30d: msg({ id: 'column.starsGained30d', message: 'Stars +30d (repository)' }),
  installs: msg({ id: 'column.installs', message: 'Installs (skills.sh)' }),
  installs24h: msg({ id: 'column.installs24h', message: 'Trending 24h (skills.sh)' }),
  hotRank: msg({ id: 'column.hotRank', message: 'Hot rank (skills.sh)' }),
  licenseClass: msg({ id: 'column.licenseClass', message: 'License' }),
  listedOfficial: msg({ id: 'column.listedOfficial', message: 'Official listing' }),
  pushedAt: msg({ id: 'column.pushedAt', message: 'Last push' }),
  flagCount: msg({ id: 'column.flagCount', message: 'Safety flags' }),
} satisfies Record<SortId, MessageDescriptor>;

export const skillBoardLabels = {
  all: msg({ id: 'board.all', message: 'All' }),
  'all-time': msg({ id: 'board.all-time', message: 'All time' }),
  trending: msg({ id: 'board.trending', message: 'Trending' }),
  hot: msg({ id: 'board.hot', message: 'Hot' }),
} satisfies Record<SkillBoard, MessageDescriptor>;

export const sortDirectionLabels = {
  desc: msg({ id: 'sort.desc', message: 'descending' }),
  asc: msg({ id: 'sort.asc', message: 'ascending' }),
};

export const scoreBandLabels = {
  high: msg({ id: 'band.high', message: 'High' }),
  medium: msg({ id: 'band.medium', message: 'Medium' }),
  low: msg({ id: 'band.low', message: 'Low' }),
  'very-low': msg({ id: 'band.very-low', message: 'Very low' }),
} satisfies Record<ScoreBand, MessageDescriptor>;

type Group = Rubric['signals'][number]['group'];

export const groupLabels = {
  reception: msg({ id: 'group.reception', message: 'Reception' }),
  maintenance: msg({ id: 'group.maintenance', message: 'Maintenance' }),
  license: msg({ id: 'group.license', message: 'License' }),
  quality: msg({ id: 'group.quality', message: 'Quality' }),
  'token-cost': msg({ id: 'group.token-cost', message: 'Token cost' }),
  safety: msg({ id: 'group.safety', message: 'Safety' }),
  evals: msg({ id: 'group.evals', message: 'Evals' }),
  provenance: msg({ id: 'group.provenance', message: 'Provenance' }),
  content: msg({ id: 'group.content', message: 'Content' }),
} satisfies Record<Group, MessageDescriptor>;

/** What each rubric group rewards, with `signals` the names of the group's signals in the rubric that scored the item. */
export const groupSentences = {
  reception: msg({
    id: 'groupSentence.reception',
    message: 'How widely the item is used and how much attention it draws, from {signals}: more earns more points.',
  }),
  maintenance: msg({
    id: 'groupSentence.maintenance',
    message: 'How recently and how often the item or its repository changes, from {signals}.',
  }),
  license: msg({ id: 'groupSentence.license', message: 'Whether a license grants use of the item, from {signals}.' }),
  quality: msg({
    id: 'groupSentence.quality',
    message: 'Whether the item is complete and well formed, from {signals}.',
  }),
  'token-cost': msg({
    id: 'groupSentence.token-cost',
    message:
      "How little the item adds to Claude's context and asks of a reader, from {signals}: less earns more points.",
  }),
  safety: msg({
    id: 'groupSentence.safety',
    message:
      'Starts at full points from {signals}; each safety flag below takes points off, down to 0. Information labels take none.',
  }),
  evals: msg({ id: 'groupSentence.evals', message: 'Whether the item ships evals or tests, from {signals}.' }),
  provenance: msg({
    id: 'groupSentence.provenance',
    message: 'Where the item comes from and who lists it, from {signals}.',
  }),
  content: msg({
    id: 'groupSentence.content',
    message: "What the item's text tells a reader, such as when to use it and how, from {signals}.",
  }),
} satisfies Record<Group, MessageDescriptor>;
