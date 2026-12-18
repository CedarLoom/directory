import {
  type CategoriesFile,
  extensionPoint,
  extensionRecord,
  gitSha,
  type ItemAudit,
  type ItemRecord as RecordValue,
  pluginRecord,
  type Pin,
  relativePath,
  type SourceId,
  type SourceKind,
  skillRecord,
  versionLabel,
} from '@directory/contracts';
import {
  currentRubric,
  type FolderEntry,
  isHighStakes,
  namesRetiredModel,
  orcaFileSignals,
  pluginFileSignals,
  readFrontmatter,
  type Scorable,
  score,
  skillFileSignals,
  textField,
} from '@directory/scoring';
import { z } from 'zod';
import type { Located } from './candidate.ts';
import type { ComponentReads } from './component-reads.ts';
import { type FitSignals, ownedSteps, signalFit } from './fit-signals.ts';
import { type GitHubLocation, repositoryId } from './github-location.ts';
import type { SkillFolders } from './item-files.ts';
import { type Assessment, pluginAssessment, skillAssessment } from './item-signals.ts';
import { jsonText } from './json-text.ts';
import { licenseFileNames, licenseOf } from './license-class.ts';
import { isFromMakers } from './makers.ts';
import { analyzePlugin, type PluginManifest } from './plugin-analyzer.ts';
import { quantizeCount, receptionSignals } from './reception.ts';
import type { RepositoryFacts } from './repository-facts.ts';
import type { Inspection } from './repository-tree.ts';
import { analyzeSkill, readSize } from './skill-analyzer.ts';
import { instructionFiles, instructionHash } from './instruction-changes.ts';
import { instructionList } from './instruction-list.ts';
import { pluginAuditText, skillAuditText } from './audit-text.ts';
import { type Flagged, type SkillFile, skillFindings } from './skill-safety.ts';

/** The kinds a rubric scores. */
export type ItemKind = 'skill' | 'plugin';

/**
 * A record that passed its contract, where the item lives, the repository whose popularity file it points to and that
 * repository's owner.
 */
interface RecordOf<K, V> {
  kind: K;
  id: string;
  location: GitHubLocation;
  repository: string;
  owner: string;
  value: V;
  /** Where each line check of a skill or of a plugin's skill, agent and command files matched, for the run report. */
  findings: readonly Flagged[];
  /** A skill's SKILL.md and scripts, compared with those of the earlier rating; never written. */
  instructions: SkillFile[];
  /** The text the rubric's model-judged criteria judge, cut to its input cap; never written. */
  auditText: string;
}

/** A record of a kind a rubric scores. */
export type ScoredRecord = RecordOf<ItemKind, z.output<typeof skillRecord | typeof pluginRecord>>;
/** A record of a CedarLoom extension, which no rubric scores. */
export type ExtensionItem = RecordOf<'extension', z.output<typeof extensionRecord>>;
export type ItemRecord = ScoredRecord | ExtensionItem;

/** Whether a rubric scores the record. */
export const isScored = (record: ItemRecord): record is ScoredRecord => record.kind !== 'extension';

/**
 * What a record is built from: the candidate, its repository's facts, the license field of its containing plugin's
 * manifest, whether the item's folder is that plugin's folder, the text of the license file in the item's own folder,
 * and what was read for its kind.
 */
export type RecordInput = {
  candidate: Located;
  facts: RepositoryFacts;
  starTrend?: number | undefined;
  /** Stars gained since the newest popularity snapshot at least 30 days old; 0 while none is that old. */
  starsGained30d?: number | undefined;
  containerLicense?: string | undefined;
  inContainerFolder?: boolean;
  folderLicenseText?: string | undefined;
  /** The makers' repository ids under their current names after renames; defaults to the configured ids. */
  makers?: ReadonlySet<string> | undefined;
} & (
  | {
      kind: 'plugin';
      inspection: Inspection;
      manifest: PluginManifest;
      components: ComponentReads;
      source: { kind: SourceKind; pin: Pin };
      /** The README of the plugin's folder, else of its repository's root. */
      readme?: string | undefined;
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
  | {
      kind: 'extension';
      /** The text of the extension's `cedarloom-extension.json`. */
      manifest: string;
    }
);
type InputOf<K extends RecordInput['kind']> = Extract<RecordInput, { kind: K }>;

const sourceOrder: readonly SourceId[] = [
  'official-marketplace',
  'community-marketplace',
  'anthropic-marketplaces',
  'codex-marketplace',
  'github',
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
  input: RecordInput,
  runDate: string,
  { signals, flags, version }: Assessment & { version?: string | undefined },
  license: Parameters<typeof licenseOf>[1] = {},
) {
  const { candidate, facts } = input;
  const repository = repositoryId(candidate.location);
  const pointer = { ref: repository, scope: 'repository', source: 'github' } as const;
  const provenance = new Set<SourceId>([...candidate.provenance, 'github']);
  return {
    id: candidate.id,
    name: candidate.name,
    links: candidate.links,
    ...(candidate.container === undefined ? {} : { container: candidate.container }),
    listedIn: candidate.listedIn,
    ...(isFromMakers(candidate.location, input.makers) ? { fromMakers: true as const } : {}),
    license: licenseOf(facts.license, {
      ...license,
      container: input.containerLicense,
      containerFolder: input.inContainerFolder,
      folderLicenseText: input.folderLicenseText,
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
      ...receptionSignals(facts, candidate.listedIn.filter((listing) => listing !== repository).length, {
        starTrend: input.starTrend,
        starsGained30d: input.starsGained30d,
      }),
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
): z.output<T> {
  return contract.parse({ ...fields, score: score(fields, currentRubric(fields.kind), runDate) });
}

/** The signals and flags of a plugin, with the manifest signals of orca-plugin.json for a plugin only Orca runs. */
function assessPlugin(input: InputOf<'plugin'>, analyzed: ReturnType<typeof analyzePlugin>) {
  const { orca } = analyzed;
  return pluginAssessment(
    { ...analyzed, source: input.source, listedIn: input.candidate.listedIn, readme: input.readme },
    orca === undefined ? pluginFileSignals(input.manifest, input.candidate.name) : orcaFileSignals(orca.manifest),
  );
}

function plugin(input: InputOf<'plugin'>, runDate: string) {
  // The scoring-only facts stay out of the record; the manifest license feeds the record's license.
  const analyzed = analyzePlugin(input.inspection, input.manifest, input.components, input.candidate);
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
    instructions,
    orca: _orca,
    ...facts
  } = analyzed;
  const folderLicenseFile = licenseFileNames(input.inspection.directories.root).length > 0;
  const assessment = assessPlugin(input, analyzed);
  const value = scored(
    pluginRecord,
    {
      ...baseFields(
        input,
        runDate,
        { ...assessment, version: facts.version },
        { manifest: manifestLicense, folderLicenseFile },
      ),
      schemaVersion: 13,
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
  return { value, findings: instructionChecks.findings, auditText: pluginAuditText(instructions.files) };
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

/** Whether the skill's name, description, body or, for a skill that is its repository, topics name a high-stakes topic. */
function skillHighStakes(input: InputOf<'skill'>, name: string | undefined): boolean {
  const frontmatter = readFrontmatter(input.text);
  return isHighStakes({
    name: name ?? input.candidate.name,
    description: textField(frontmatter, 'description'),
    // The tags are the repository's topics, so they speak for a skill only where the repository is the skill.
    tags: input.candidate.location.path === '' ? input.facts.topics : [],
    body: frontmatter.body,
  });
}

/** The signals and flags of a skill from its analysis, size and line findings. */
function assessSkill(
  input: InputOf<'skill'>,
  analysis: ReturnType<typeof analyzeSkill> & ReturnType<typeof readSize>,
  findings: readonly Flagged[],
) {
  return skillAssessment(
    {
      ...analysis,
      scripts: input.folders.scripts,
      tests: input.tests,
      findings,
      highStakes: skillHighStakes(input, analysis.name),
      retiredModel: [input.text, ...input.scripts.map(({ text }) => text)].some(namesRetiredModel),
    },
    // A repository that is one skill has no skill folder; its clone folder is named by whoever clones it.
    skillFileSignals(
      input.text,
      input.candidate.location.path === '' ? undefined : input.candidate.name,
      input.entries,
    ),
  );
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
    unknownTools: _unknownTools,
    duplicateInstructions: _duplicateInstructions,
    ...facts
  } = analysis;
  const size = readSize(input.text, input.scripts);
  const assessment = assessSkill(input, { ...analysis, ...size }, findings);
  return scored(
    skillRecord,
    {
      ...baseFields(input, runDate, assessment, { declared: declaredLicense, folderLicenseFile: input.licenseFile }),
      schemaVersion: 18,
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

// The fields of cedarloom-extension.json the record reads; CedarLoom checks the rest when it installs the extension.
const extensionManifest = z.looseObject({
  version: z.string(),
  ...Object.fromEntries(extensionPoint.options.map((point) => [point, z.array(z.unknown()).optional()])),
});

function extension(input: InputOf<'extension'>, runDate: string) {
  const manifest = jsonText.pipe(extensionManifest).parse(input.manifest);
  const contributions = Object.fromEntries(
    extensionPoint.options.flatMap((point) => {
      const entries = manifest[point];
      return Array.isArray(entries) && entries.length > 0 ? [[point, entries.length]] : [];
    }),
  );
  const parsedVersion = versionLabel.safeParse(manifest.version);
  const version = parsedVersion.success ? parsedVersion.data : undefined;
  // No rubric scores an extension, so it names no rated commit.
  const { ratedCommit: _ratedCommit, ...fields } = baseFields(input, runDate, {
    signals: {},
    flags: [],
    version,
  });
  return extensionRecord.parse({
    ...fields,
    schemaVersion: 1,
    kind: 'extension',
    host: 'cedarloom',
    ...(version === undefined ? {} : { version }),
    contributions,
  });
}

/** Builds the record of one item and parses it with its contract; a refused record throws a ZodError. */
export function buildRecord(input: InputOf<ItemKind>, runDate: string): ScoredRecord;
export function buildRecord(input: RecordInput, runDate: string): ItemRecord;
export function buildRecord(input: RecordInput, runDate: string): ItemRecord {
  const { id, location } = input.candidate;
  const base = { id, location, repository: repositoryId(location), owner: location.owner };
  if (input.kind === 'extension')
    return {
      ...base,
      kind: 'extension',
      value: extension(input, runDate),
      findings: [],
      instructions: [],
      auditText: '',
    };
  if (input.kind === 'plugin') return { ...base, kind: 'plugin', ...plugin(input, runDate), instructions: [] };
  const findings = skillFindings(input.text, input.scripts);
  const instructions = instructionFiles(input.text, input.scripts);
  return {
    ...base,
    kind: 'skill',
    value: skill(input, runDate, findings, instructions),
    findings,
    instructions,
    auditText: skillAuditText(input.text),
  };
}

/** The scored record with changed fields, scored again. */
function rescored(record: ScoredRecord, changes: Partial<ScoredRecord['value']>, runDate: string): ScoredRecord {
  const value =
    record.value.kind === 'skill'
      ? scored(skillRecord, { ...record.value, ...changes }, runDate)
      : scored(pluginRecord, { ...record.value, ...changes }, runDate);
  return { ...record, value };
}

/** The record with changed fields, scored again where a rubric scores its kind. */
function changed(
  record: ItemRecord,
  changes: Pick<Partial<ItemRecord['value']>, 'itemLastCommit' | 'category'>,
  runDate: string,
): ItemRecord {
  if (record.kind === 'extension') return { ...record, value: extensionRecord.parse({ ...record.value, ...changes }) };
  return rescored(record, changes, runDate);
}

/** The record with the model's answers to its rubric's judged criteria, scored again, as the score reads them. */
export function withAudit(record: ScoredRecord, audit: ItemAudit, runDate: string): ScoredRecord {
  return rescored(record, { audit }, runDate);
}

/** The record with the date of its item's last commit, scored again, as the item-age scale reads it. */
export function withLastCommit(record: ItemRecord, itemLastCommit: string, runDate: string): ItemRecord {
  return changed(record, { itemLastCommit }, runDate);
}

/** The record with the category the curated file gives its id, else its container's, else its repository's. */
export function withCategory(
  record: ItemRecord,
  categories: CategoriesFile['categories'],
  runDate: string,
): ItemRecord {
  const { id, container } = record.value;
  const keys = [id, ...(container === undefined ? [] : [container]), record.repository];
  const category = keys.map((key) => categories[key]).find((found) => found !== undefined);
  if (category === undefined) return record;
  return changed(record, { category }, runDate);
}

/** The skill record with its skills.sh installs, scored again, as the score reads the signals. */
export function withInstalls(record: ScoredRecord, installs: number, runDate: string): ScoredRecord {
  const signals = { ...record.value.signals, installs: quantizeCount(installs) };
  return { ...record, value: scored(skillRecord, { ...record.value, signals }, runDate) };
}
