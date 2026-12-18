import type {
  Category,
  CodeUse,
  CodingAgent,
  ExtensionPoint,
  IndexFile,
  Kind,
  LicenseClass,
  Maintenance,
  Row,
  ScoredKind,
} from './data-types.ts';

/** Returns the list as given; it does not compile when the list misses a value of `T`. */
function everyValueOf<T extends string>() {
  return <const L extends readonly T[]>(list: L & ([T] extends [L[number]] ? unknown : never)): L => list;
}

export const kinds = everyValueOf<Kind>()(['skill', 'plugin', 'extension']);
/** The kinds a rubric scores. */
export const scoredKinds = everyValueOf<ScoredKind>()(['skill', 'plugin']);
/** The path segment of each kind's pages. */
export const kindPaths: Readonly<Record<Kind, string>> = {
  skill: 'skill',
  plugin: 'plugin',
  extension: 'extension',
};

/** Whether a raw index row belongs to one of the kinds the site lists. */
export function isListedRow(row: IndexFile['items'][number]): row is Row {
  return row.kind === 'skill' || row.kind === 'plugin' || row.kind === 'extension';
}

/** The kind whose pages a path segment names, or undefined for a segment no kind's pages use. */
export function kindOfPath(segment: string): Kind | undefined {
  return kinds.find((kind) => kindPaths[kind] === segment);
}

export const licenseClasses = everyValueOf<LicenseClass>()([
  'permissive',
  'copyleft',
  'source-available',
  'none',
  'withheld',
]);
export const categories = everyValueOf<Category>()([
  'workflow',
  'memory-notes',
  'accounts-usage',
  'code-quality',
  'release-ci',
  'domain-tools',
]);
export const extensionPoints = everyValueOf<ExtensionPoint>()([
  'commands',
  'views',
  'actions',
  'settings',
  'providers',
  'agentPlugins',
  'checks',
]);
export const maintenanceStates = everyValueOf<Maintenance>()(['active', 'inactive', 'archived', 'unknown']);
export const codeUses = everyValueOf<CodeUse>()(['no-code-found', 'runs-code', 'unknown']);
export const codingAgents = everyValueOf<CodingAgent>()([
  'claude-code',
  'codex',
  'antigravity',
  'opencode',
  'copilot-cli',
  'orca',
]);
/** The product name of each coding agent, which no locale translates. */
export const agentNames: Readonly<Record<CodingAgent, string>> = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  antigravity: 'Antigravity',
  opencode: 'OpenCode',
  'copilot-cli': 'Copilot CLI',
  orca: 'Orca',
};
