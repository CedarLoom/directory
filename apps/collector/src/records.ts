import {
  gitSha,
  type ItemRecord as RecordValue,
  mcpServerRecord,
  pluginRecord,
  type Pin,
  relativePath,
  type SourceId,
  type SourceKind,
  skillRecord,
} from '@directory/contracts';
import {
  currentRubric,
  type FolderEntry,
  isHighStakes,
  pluginFileSignals,
  readFrontmatter,
  type Scorable,
  type Score,
  score,
  skillFileSignals,
  textField,
} from '@directory/scoring';
import type { z } from 'zod';
import type { Located } from './candidate.ts';
import type { ComponentReads } from './component-reads.ts';
import { type FitSignals, ownedSteps, signalFit } from './fit-signals.ts';
import { type GitHubLocation, repositoryId } from './github-location.ts';
import type { SkillFolders } from './item-files.ts';
import { type Assessment, mcpServerAssessment, pluginAssessment, skillAssessment } from './item-signals.ts';
import { licenseFileNames, licenseOf } from './license-class.ts';
import { isFromMakers } from './makers.ts';
import type { McpServerFacts } from './mcp-server-analyzer.ts';
import { analyzePlugin, type PluginManifest } from './plugin-analyzer.ts';
import { receptionSignals } from './reception.ts';
import type { RepositoryFacts } from './repository-facts.ts';
import type { Inspection } from './repository-tree.ts';
import { analyzeSkill, readSize } from './skill-analyzer.ts';
import { instructionFiles, instructionHash } from './instruction-changes.ts';
import { instructionList } from './instruction-list.ts';
import { type Flagged, type SkillFile, skillFindings } from './skill-safety.ts';

export type ItemKind = 'skill' | 'plugin' | 'mcp-server';

/**
 * A record that passed its contract, where the item lives, the repository whose popularity file it points to and that
 * repository's owner.
 */
export interface ItemRecord {
  kind: ItemKind;
  id: string;
  location: GitHubLocation;
  repository: string;
  owner: string;
  value: z.output<typeof skillRecord | typeof pluginRecord | typeof mcpServerRecord> & { score: Score };
  /** Where each line check of a skill or of a plugin's skill, agent and command files matched, for the run report. */
  findings: readonly Flagged[];
  /** A skill's SKILL.md and scripts, compared with those of the earlier rating; never written. */
  instructions: SkillFile[];
}

/**
 * What a record is built from: the candidate, its repository's facts, the license field of its containing plugin's
 * manifest, whether the item's folder is that plugin's folder, the text of the license file in the item's own folder,
 * and what was read for its kind.
 */
export type RecordInput = {
  candidate: Located;
  facts: RepositoryFacts;
  starTrend?: number | undefined;
  containerLicense?: string | undefined;
  inContainerFolder?: boolean;
  folderLicenseText?: string | undefined;
} & (
  | {
      kind: 'plugin';
      inspection: Inspection;
      manifest: PluginManifest;
      components: ComponentReads;
      source: { kind: SourceKind; pin: Pin };
    }
  | {
      kind: 'skill';
      text: string;
      scripts: SkillFile[];
      folders: SkillFolders;
      entries: FolderEntry[];
      tests: boolean;
      licenseFile: boolean;
    }
  | { kind: 'mcp-server'; mcpServer: McpServerFacts }
);
type InputOf<K extends ItemKind> = Extract<RecordInput, { kind: K }>;

const sourceOrder: readonly SourceId[] = [
  'official-marketplace',
  'community-marketplace',
  'anthropic-marketplaces',
  'github',
  'mcp-registry',
  'skills-sh',
  'seeds',
];

/** The commit a location names, or the default branch head the run read for `HEAD`; a branch or tag names none. */
function locationCommit(ref: string, headSha: string | undefined): string | undefined {
  if (gitSha.safeParse(ref).success) return ref;
  return ref === 'HEAD' ? headSha : undefined;
}

/** The commit the record rates, where the location names one. */
function ratedCommit(ref: string, headSha: string | undefined) {
  const commit = locationCommit(ref, headSha);
  return commit === undefined ? {} : { ratedCommit: commit };
}

/** The fields every kind shares; a release or a version label counts as a release. */
function baseFields(
  { candidate, facts, starTrend, containerLicense, inContainerFolder, folderLicenseText }: RecordInput,
  runDate: string,
  { signals, flags, version }: Assessment & { version?: string | undefined },
  license: Parameters<typeof licenseOf>[1] = {},
) {
  const repository = repositoryId(candidate.location);
  const pointer = { ref: repository, scope: 'repository', source: 'github' } as const;
  const provenance = new Set<SourceId>([...candidate.provenance, 'github']);
  return {
    schemaVersion: 4,
    id: candidate.id,
    name: candidate.name,
    links: candidate.links,
    ...(candidate.container === undefined ? {} : { container: candidate.container }),
    listedIn: candidate.listedIn,
    ...(isFromMakers(candidate.location) ? { fromMakers: true as const } : {}),
    license: licenseOf(facts.license, {
      ...license,
      container: containerLicense,
      containerFolder: inContainerFolder,
      folderLicenseText,
      rootLicenseText: facts.rootLicenseText,
    }),
    ...(facts.maintenance === undefined ? {} : { maintenance: facts.maintenance }),
    ...ratedCommit(candidate.location.ref, facts.maintenance?.headSha),
    ...(facts.ownerAvatarUrl === undefined ? {} : { ownerAvatarUrl: facts.ownerAvatarUrl }),
    popularity: [
      { signal: 'stars', ...pointer },
      { signal: 'starsGained30d', ...pointer },
    ],
    signals: {
      // Self-hosted marketplaces (same repository id) do not count as independent catalog listings.
      ...receptionSignals(facts, candidate.listedIn.filter((listing) => listing !== repository).length, starTrend ?? 0),
      release: facts.maintenance?.latestRelease !== undefined || version !== undefined,
      ...signals,
    },
    flags,
    tags: facts.topics,
    cedarloomFit: { label: 'not-assessed', tags: [] },
    provenance: sourceOrder.filter((source) => provenance.has(source)),
    changedAt: runDate,
  };
}

/** The fit the signals set; the makers' own items are not placed beside CedarLoom. */
function fitOf({ location }: Located, signals: FitSignals) {
  return isFromMakers(location) ? { label: 'not-assessed' as const, tags: [] } : signalFit(signals);
}

/** Parses the record with its score, which the scorer computes from the fields the contract then checks. */
function scored<T extends z.ZodType<RecordValue>>(
  contract: T,
  fields: Scorable & Record<string, unknown>,
  runDate: string,
): z.output<T> & { score: Score } {
  const value = score(fields, currentRubric(fields.kind), runDate);
  return { ...contract.parse({ ...fields, score: value }), score: value };
}

function plugin(input: InputOf<'plugin'>, runDate: string) {
  // The scoring-only facts stay out of the record; the manifest license feeds the record's license.
  const analyzed = analyzePlugin(input.inspection, input.manifest, input.components, input.candidate.entryLicense);
  const {
    manifestLicense,
    rootClaudeMd: _rootClaudeMd,
    hooks,
    steps,
    mcpUnpinnedPackage: _mcpUnpinnedPackage,
    mcpSecretsRequired: _mcpSecretsRequired,
    mcpHeadersHelper: _mcpHeadersHelper,
    modules: _modules,
    themesOrWorkflows: _themesOrWorkflows,
    workflowCode: _workflowCode,
    instructionChecks,
    unknownManifestKeys: _unknownManifestKeys,
    ...facts
  } = analyzed;
  const folderLicenseFile = licenseFileNames(input.inspection.directories.root).length > 0;
  const assessment = pluginAssessment(
    { ...analyzed, source: input.source, listedIn: input.candidate.listedIn },
    pluginFileSignals(input.manifest, input.candidate.name),
  );
  const value = scored(
    pluginRecord,
    {
      ...baseFields(
        input,
        runDate,
        { ...assessment, version: facts.version },
        { manifest: manifestLicense, folderLicenseFile },
      ),
      schemaVersion: 8,
      kind: 'plugin',
      cedarloomFit: fitOf(input.candidate, {
        alwaysOnEvents: hooks.flatMap(({ alwaysOnEvents }) => alwaysOnEvents),
        steps,
        owner: 'plugin',
      }),
      ...facts,
      // Required dependencies are not read yet.
      dependencies: [],
      sourceKind: input.source.kind,
      pin: input.source.pin,
      ...(input.candidate.installs === undefined ? {} : { installs: input.candidate.installs }),
      flagLines: flagLines(instructionChecks.findings),
    },
    runDate,
  );
  return { value, findings: instructionChecks.findings };
}

/** The findings whose file is a path: a command a plugin.json gives inline or a file name that is no path is third-party text. */
function flagLines(findings: readonly Flagged[]): Flagged[] {
  return findings.filter(({ file }) => relativePath.safeParse(file).success);
}

/** The skill folder at a known commit. */
function copyFrom({ owner, repo, path, ref }: GitHubLocation, headSha: string | undefined) {
  const commit = locationCommit(ref, headSha);
  return commit === undefined ? {} : { copyFrom: { repository: `${owner}/${repo}`, path, commit } };
}

function skill(input: InputOf<'skill'>, runDate: string, findings: readonly Flagged[], instructions: SkillFile[]) {
  const analysis = analyzeSkill(input.text, input.entries);
  // The scoring-only facts stay out of the record.
  const {
    name,
    declaredLicense,
    unrestrictedBash: _unrestrictedBash,
    hiddenUnicode: _hiddenUnicode,
    pipeToShell: _pipeToShell,
    permissionBypass: _permissionBypass,
    unknownFields: _unknownFields,
    missingFiles: _missingFiles,
    ...facts
  } = analysis;
  const frontmatter = readFrontmatter(input.text);
  const highStakes = isHighStakes({
    name: name ?? input.candidate.name,
    description: textField(frontmatter, 'description'),
    // The tags are the repository's topics, so they speak for a skill only where the repository is the skill.
    tags: input.candidate.location.path === '' ? input.facts.topics : [],
    body: frontmatter.body,
  });
  const size = readSize(input.text, input.scripts);
  const assessment = skillAssessment(
    { ...analysis, ...size, scripts: input.folders.scripts, tests: input.tests, findings, highStakes },
    // A repository that is one skill has no skill folder; its clone folder is named by whoever clones it.
    skillFileSignals(input.text, input.candidate.location.path === '' ? undefined : input.candidate.name),
  );
  return scored(
    skillRecord,
    {
      ...baseFields(input, runDate, assessment, { declared: declaredLicense, folderLicenseFile: input.licenseFile }),
      schemaVersion: 13,
      ...(name === undefined ? {} : { name }),
      kind: 'skill',
      cedarloomFit: fitOf(input.candidate, {
        alwaysOnEvents: [],
        steps: ownedSteps([name ?? input.candidate.name]),
        owner: 'skill',
      }),
      ...facts,
      ...size,
      instructions: instructionList(input.text, input.scripts),
      files: input.folders,
      flagLines: flagLines(findings),
      ...copyFrom(input.candidate.location, input.facts.maintenance?.headSha),
      instructionHash: instructionHash(instructions),
    },
    runDate,
  );
}

function mcpServer(input: InputOf<'mcp-server'>, runDate: string) {
  const { candidate, mcpServer: server } = input;
  const assessment = mcpServerAssessment(server, candidate.name, candidate.location.owner);
  return scored(
    mcpServerRecord,
    { ...baseFields(input, runDate, { ...assessment, version: server.version }), kind: 'mcp-server', ...server },
    runDate,
  );
}

/** Builds the record of one item and parses it with its contract; a refused record throws a ZodError. */
export function buildRecord(input: RecordInput, runDate: string): ItemRecord {
  const { id, location } = input.candidate;
  const base = { kind: input.kind, id, location, repository: repositoryId(location), owner: location.owner };
  if (input.kind === 'plugin') return { ...base, ...plugin(input, runDate), instructions: [] };
  if (input.kind === 'mcp-server') return { ...base, value: mcpServer(input, runDate), findings: [], instructions: [] };
  const findings = skillFindings(input.text, input.scripts);
  const instructions = instructionFiles(input.text, input.scripts);
  return { ...base, value: skill(input, runDate, findings, instructions), findings, instructions };
}
