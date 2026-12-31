import { type AuditFile, type AuditRunFile, type CategoriesFile, count, popularityFile } from '@directory/contracts';
import { z, ZodError } from 'zod';
import { type Candidate, joinRootPlugins, type Located, mergeCandidates, sole } from './candidate.ts';
import { byCodeUnits } from './code-unit-order.ts';
import { type DataFiles, dataFiles } from './data-files.ts';
import { applyExclusions, type Exclusions } from './exclusions.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, locationId, repositoryId } from './github-location.ts';
import { readCapabilities } from './cedarloom-capabilities.ts';
import { type HttpClient, RequestError } from './http-client.ts';
import { type InspectedPlace, inspectionCandidates, skillCandidates } from './inspection-candidates.ts';
import {
  type ComponentItems,
  componentDocuments,
  componentItems,
  componentTargets,
  manifestLicense,
  type PluginManifest,
  readManifest,
} from './plugin-analyzer.ts';
import { readComponentFiles, readComponents } from './component-reads.ts';
import { issueSummary } from './issue-summary.ts';
import { type ItemFile, readItemFiles, readSkillFiles } from './item-files.ts';
import { withLastCommits } from './item-last-commits.ts';
import { type SummarySettings, summarize } from './item-summaries.ts';
import { licenseFileNames, UnknownLicenseError } from './license-class.ts';
import { currentMakersIds, isFromMakers, makersRepositories, pinsMakersRepository } from './makers.ts';
import { starsGained30d, starTrend30d } from './popularity-file.ts';
import { readPreviousSkills } from './previous-skills.ts';
import { withRatingChanges } from './rating-changes.ts';
import {
  buildRecord,
  type ExtensionItem,
  isScored,
  type ItemRecord,
  type RecordInput,
  type ScoredRecord,
  withAudit,
  withCategory,
  withInstalls,
} from './records.ts';
import { type AuditRun, type AuditSettings, auditRecords } from './audit-step.ts';
import { currentAudit, recordAudit } from './audits.ts';
import { type RepositoryFacts, readFacts } from './repository-facts.ts';
import {
  currentId,
  currentNames,
  currentRepository,
  earlierNames,
  idsUnderEveryName,
  type Renames,
  withEarlierNames,
} from './repository-renames.ts';
import { type Inspection, manifestPaths } from './repository-tree.ts';
import { internalSkill } from './skill-analyzer.ts';
import { lineFlags } from './skill-safety.ts';
import { instructionFlags } from './item-signals.ts';
import {
  boardInstalls,
  currentSkillsSh,
  matchSkillsSh,
  readSkillInstalls,
  readSkillsSh,
  type SkillsShBoard,
  skillsShCandidateKey,
} from './skills-sh.ts';
import { inspectPlaces } from './place-inspection.ts';
import { lineFlagRun, type RunReport, runReport } from './run-report.ts';
import type { SourceAdapter } from './source-adapter.ts';
import { readSummarySources, summarySourceKey } from './summary-sources.ts';
import { searchTopics } from './topic-search.ts';

export interface CollectOptions {
  /** The adapters that read GitHub through the run's client. */
  adapters: readonly SourceAdapter[];
  /** The skills.sh client, which reads the public HTML pages without any GitHub token. */
  skillsShClient: HttpClient;
  topics: readonly string[];
  excluded: Exclusions;
  /** The category of each item, container or repository id, from `curation/categories.json`. */
  categories: CategoriesFile['categories'];
  /** The data files of the last run, so unchanged files keep their bytes and live skills stay listed. */
  previous: DataFiles;
  /** The data files of another run, read for its summaries alone. */
  summariesFrom?: DataFiles | undefined;
  /** The run's start as an ISO date-time; its date is the run date. */
  runAt: string;
  summaries: SummarySettings;
  /** The model's judgments of item texts by `<kind>/<id>`, from `audits/`. */
  audits: ReadonlyMap<string, AuditFile>;
  /** The newest pass record from `audits/runs/`, carried into the data folder and run report. */
  latestAuditRun?: AuditRunFile | undefined;
  /** Asks the model for the audits of texts without a current one; a local run sets it, the refresh never does. */
  audit?: AuditSettings | undefined;
  log: (line: string) => void;
}

// Plugin records per run, most starred repositories first; it keeps a run well below the request cap.
const perKind = 60;
// Total non-makers skill cap; retained live skills and daily skills.sh additions grow smoothly up to this bound.
const perSkill = 2000;
// Baseline non-makers skill places filled from GitHub topic and marketplace sources on a fresh run.
const perGitHubSkills = 300;
// Maximum new skills added from skills.sh per daily run, pacing summary generation and growth.
const newSkillsShPerRun = 100;
const perTopic = 30;
const listedKinds = ['skill', 'plugin', 'extension'] as const satisfies readonly (keyof RunReport['items'])[];

function isLocated(candidate: Candidate): candidate is Located {
  return candidate.location !== undefined;
}

/** The candidates of the makers' repositories and the others, which alone compete for the places of each kind. */
function byMakers(candidates: readonly Located[], renames: Renames): { makers: Located[]; others: Located[] } {
  const current = currentMakersIds(renames);
  return {
    makers: candidates.filter(({ location }) => isFromMakers(location, current)),
    others: candidates.filter(({ location }) => !isFromMakers(location, current)),
  };
}

function uniqueRepositories(repositories: readonly Repository[]): Repository[] {
  return [...new Map(repositories.map((repository) => [repositoryId(repository), repository])).values()];
}

/** A candidate with the facts of its repository. */
interface Ranked {
  candidate: Located;
  facts: RepositoryFacts;
}

/** The candidates of one kind whose repository GitHub found, most stars first, then by id. */
function ranked(
  candidates: readonly Located[],
  kind: Candidate['kind'],
  facts: ReadonlyMap<string, RepositoryFacts>,
): Ranked[] {
  return candidates
    .flatMap((candidate) => {
      const found = facts.get(repositoryId(candidate.location));
      return candidate.kind === kind && found !== undefined ? [{ candidate, facts: found }] : [];
    })
    .toSorted(
      (first, second) => second.facts.stars - first.facts.stars || (first.candidate.id < second.candidate.id ? -1 : 1),
    );
}

/** The ranked items in turns: each repository's first item in ranked order, then each one's second, and so on. */
function inTurns(items: readonly Ranked[]): Ranked[] {
  const counts = new Map<string, number>();
  return items
    .map((item) => {
      const id = repositoryId(item.candidate.location);
      const turn = counts.get(id) ?? 0;
      counts.set(id, turn + 1);
      return { item, turn };
    })
    .toSorted((first, second) => first.turn - second.turn)
    .map(({ item }) => item);
}

/** What was read for a selected item: its record, nothing (it keeps its place without a record) or a refusal. */
type Read = ItemRecord | undefined | 'refused';

// A refill reads as many items as the round before refused; the bound keeps a run of refusals within the request cap.
const refills = 2;

/** Reads the ranked items in batches until `limit` of them are not refused; a refused item frees its place for the next. */
async function fill(
  items: readonly Ranked[],
  limit: number,
  read: (batch: readonly Ranked[]) => Promise<Read[]>,
  rounds = refills,
): Promise<ItemRecord[]> {
  // A round starts at an index rather than a copy of the rest, as an unbounded fill can run one round per item.
  const round = async (start: number, open: number, left: number): Promise<ItemRecord[]> => {
    const batch = items.slice(start, start + open);
    if (batch.length === 0) return [];
    const kept = (await read(batch)).filter((one) => one !== 'refused');
    const rest = left === 0 ? [] : await round(start + batch.length, open - kept.length, left - 1);
    return [...kept.filter((one) => one !== undefined), ...rest];
  };
  return round(0, limit, rounds);
}

function countByKind(items: readonly { kind: Candidate['kind'] }[]): RunReport['items'] {
  const counts: RunReport['items'] = { marketplace: 0, plugin: 0, skill: 0, extension: 0 };
  for (const { kind } of items) counts[kind] += 1;
  return counts;
}

type Refuse = (id: string, error: Error) => void;

/** Logs a refusal by id, issue paths and codes only: an issue message could quote third-party text. */
function refusalLogger(log: (line: string) => void, counter: { refused: number }): Refuse {
  return (id, error) => {
    counter.refused += 1;
    const detail = error instanceof ZodError ? issueSummary(error, 'value') : error.message;
    log(`${id}: refused: ${detail}`);
  };
}

type Build = (input: RecordInput) => ItemRecord | 'refused';

const tooLarge = 'a file is cut by GitHub or over the size cap';
// A plugin manifest whose license cannot be read refuses the items the plugin holds.
const unreadManifest = { 'too-large': tooLarge, invalid: 'the manifest of its plugin is no JSON object' } as const;

type ManifestRead = { license: string | undefined } | keyof typeof unreadManifest;

/** The folder of the plugin that holds an item and the license field of that plugin's manifest, once read. */
interface Holder {
  location: GitHubLocation;
  license: ManifestRead | undefined;
}

/**
 * The listed plugins and the topic repositories with a plugin manifest at their root, by id: where each lives and the
 * license field of each manifest read so far.
 */
interface Containers {
  locations: Map<string, GitHubLocation>;
  /** The license field of each listed plugin's marketplace entry, its manifest's when plugin.json states none. */
  entryLicenses: ReadonlyMap<string, string>;
  /** Filled before the items a plugin holds are built. */
  licenses: Map<string, ManifestRead>;
  /** The ids of the plugins listed at each folder, by the folder's id, excluded ones too, as they share the folder. */
  folders: ReadonlyMap<string, readonly string[]>;
  /**
   * The shared folder of each item, by its id, found where several plugins share a folder and so held by none; the
   * folder's manifest, without any entry license, still gives its license.
   */
  shared: Map<string, SharedHolder>;
}

/** A shared folder as the listed plugin `plugin` read it, at that plugin's ref, or as topic search read it, at HEAD. */
interface SharedHolder extends Holder {
  plugin?: string;
}

/**
 * Records the shared folder of an item: as the listed plugin first in code-unit order of its id read it, else as topic
 * search read it, so the license does not depend on which read ends first.
 */
function share(shared: Map<string, SharedHolder>, id: string, holder: SharedHolder): void {
  const held = shared.get(id);
  const first =
    held === undefined ||
    (holder.plugin !== undefined && (held.plugin === undefined || byCodeUnits(holder.plugin, held.plugin) < 0));
  if (first) shared.set(id, holder);
}

/** The ids of the plugins at each folder, by the folder's id. */
function folderPlugins(candidates: readonly Candidate[]): Map<string, string[]> {
  const plugins = candidates.filter(
    (candidate): candidate is Located => candidate.kind === 'plugin' && isLocated(candidate),
  );
  return new Map(
    [...Map.groupBy(plugins, ({ location }) => locationId(location))].map(([folder, at]) => [
      folder,
      at.map(({ id }) => id),
    ]),
  );
}

/** The listed plugins as containers, before any manifest is read, and the folders of all plugins found in the sources. */
function listedContainers(listed: readonly Located[], sourced: readonly Candidate[]): Containers {
  const plugins = listed.filter(({ kind }) => kind === 'plugin');
  return {
    folders: folderPlugins(sourced),
    locations: new Map(plugins.map(({ id, location }) => [id, location])),
    entryLicenses: new Map(
      plugins.flatMap(({ id, entryLicense }) => (entryLicense === undefined ? [] : [[id, entryLicense]])),
    ),
    licenses: new Map(),
    shared: new Map(),
  };
}

/** The folder and manifest license of the plugin that holds a candidate, or of the shared folder it was found in. */
function holderOf({ id, container }: Located, { locations, licenses, shared }: Containers): Holder | undefined {
  if (container === undefined) return shared.get(id);
  const location = locations.get(container);
  return location === undefined ? undefined : { location, license: licenses.get(container) };
}

/** The star trend and the star change over 30 days, from the published popularity file; 0 without one. */
function starGrowth(previous: DataFiles, repository: string, stars: number, runDate: string) {
  const text = previous.get(`popularity/${repository}.json`);
  if (text === undefined) return { starTrend: 0, starsGained30d: 0 };
  const file = popularityFile.parse(JSON.parse(text));
  return {
    starTrend: starTrend30d(file, stars, runDate),
    starsGained30d: starsGained30d(file, stars, runDate) ?? 0,
  };
}

/**
 * Builds a record, with the manifest license of the plugin that holds the item, or logs a refusal when its facts do not
 * fit the record, its license is unknown or its plugin's manifest is too large or no JSON object.
 */
function recordBuilder(
  runDate: string,
  refuse: Refuse,
  { containers, previous, makers }: { containers: Containers; previous: DataFiles; makers: ReadonlySet<string> },
): Build {
  return (input) => {
    const { id, location } = input.candidate;
    const holder = holderOf(input.candidate, containers);
    const manifest = holder?.license;
    if (typeof manifest === 'string') {
      refuse(id, new Error(unreadManifest[manifest]));
      return 'refused';
    }
    const growth = starGrowth(previous, repositoryId(location), input.facts.stars, runDate);
    try {
      // An item lives in its plugin's repository, so the same path is the plugin's own folder.
      return buildRecord(
        holder === undefined
          ? { ...input, ...growth, makers }
          : {
              ...input,
              ...growth,
              makers,
              containerLicense: manifest?.license,
              inContainerFolder: holder.location.path === location.path,
            },
        runDate,
      );
    } catch (error) {
      if (!(error instanceof ZodError || error instanceof UnknownLicenseError)) throw error;
      refuse(id, error);
      return 'refused';
    }
  };
}

/** What every reader of selected items uses. */
interface Reading {
  client: HttpClient;
  refuse: Refuse;
  build: Build;
  containers: Containers;
  /** SKILL.md texts already read while building skill records, reused by the summary step. */
  skillTexts: Map<string, string>;
}

/** The topic repositories that have an id; a name too long for one is refused, so it cannot stop the run. */
function identified(repositories: readonly Repository[], refuse: Refuse): Repository[] {
  return repositories.filter((repository) => {
    try {
      repositoryId(repository);
      return true;
    } catch (error) {
      if (!(error instanceof ZodError)) throw error;
      refuse('topic search', error);
      return false;
    }
  });
}

type Inspected = Awaited<ReturnType<typeof inspectPlaces>>;
type ComponentRead = Awaited<ReturnType<typeof readComponents>>[number];

/**
 * The items the inspected places hold, those of a plugin at the component locations read for it; a place with a layout
 * file over its size cap is refused.
 */
function placeItems(
  places: readonly InspectedPlace[],
  inspections: Inspected,
  refuse: Refuse,
  {
    components = [],
    extract = inspectionCandidates,
  }: { components?: readonly (ComponentItems | undefined)[]; extract?: typeof inspectionCandidates } = {},
) {
  const found: Candidate[] = [];
  for (const [index, place] of places.entries()) {
    const inspection = inspections[index];
    if (inspection === 'too-large') refuse(place.container ?? repositoryId(place.location), new Error(tooLarge));
    else if (inspection !== undefined) found.push(...extract(place, inspection, refuse, components[index]));
  }
  return found;
}

/** What a record is built from, and the license files in the item's own folder at the ref its files were read at. */
interface Unbuilt {
  input: RecordInput;
  location: GitHubLocation;
  licenseFiles: readonly string[];
}

/**
 * Builds each record; one whose license is the license file in its folder, when the folder holds just that one, is
 * built again with the file's text, so that only a file that decides the record is read.
 */
async function buildRecords(
  { client, build }: Reading,
  items: readonly (Unbuilt | 'refused' | undefined)[],
): Promise<Read[]> {
  const records = items.map((item) => (typeof item === 'object' ? build(item.input) : item));
  const targets = items.flatMap((item, index) => {
    const record = records[index];
    if (typeof item !== 'object' || typeof record !== 'object') return [];
    const { location } = item;
    const [file, ...others] = item.licenseFiles;
    const { license } = record.value;
    // Before its text is read, the folder's license file is the only license file source without an SPDX id.
    const decides = license.source === 'license-file' && license.spdx === undefined;
    return decides && file !== undefined && others.length === 0 ? [{ index, input: item.input, location, file }] : [];
  });
  const reads = await readItemFiles(client, targets, 'file');
  for (const [at, { index, input }] of targets.entries()) {
    const file = reads[at]?.file;
    // A license file over the size cap is no reason to refuse the item; it stays unnamed.
    if (file !== undefined && file !== 'too-large') records[index] = build({ ...input, folderLicenseText: file.text });
  }
  return records;
}

/**
 * Leaves the items found in a folder that several plugins share without a container, as which plugin holds them cannot
 * be told, and records the folder's manifest license for them; one that an entry lists keeps that entry's plugin, as
 * the listing joins it.
 */
function unshare(
  inspected: { inspections: Inspected; found: readonly Candidate[] },
  batch: readonly Ranked[],
  { folders, shared }: Containers,
): Candidate[] {
  const holders = new Map(
    batch.flatMap(({ candidate: { id, location } }, index): [string, SharedHolder][] => {
      const inspection = inspected.inspections[index];
      if (typeof inspection !== 'object' || folders.get(locationId(location))?.length === 1) return [];
      return [[id, { location, license: manifestLicense(inspection.files, undefined), plugin: id }]];
    }),
  );
  return inspected.found.map(({ container, ...item }) => {
    const holder = container === undefined ? undefined : holders.get(container);
    if (holder === undefined) return container === undefined ? item : { ...item, container };
    share(shared, item.id, holder);
    return item;
  });
}

/**
 * Reads the component locations of each plugin with a manifest and then the files of its skills, agents and commands,
 * which give its requested tools and the flags of their text.
 */
async function readPluginComponents(
  client: HttpClient,
  batch: readonly Ranked[],
  inspections: Inspected,
  manifests: readonly (PluginManifest | undefined)[],
): Promise<ComponentRead[]> {
  const locations = await readComponents(
    client,
    batch.map(({ candidate: { location } }, index) => {
      const [inspection, manifest] = [inspections[index], manifests[index]];
      const read = typeof inspection === 'object' && manifest !== undefined;
      return { location, ...(read ? componentTargets(inspection, manifest) : { folders: [], texts: [] }) };
    }),
  );
  return readComponentFiles(
    client,
    locations,
    batch.map(({ candidate: { location } }, index) => {
      const [inspection, manifest, read] = [inspections[index], manifests[index], locations[index]];
      const located =
        typeof inspection === 'object' &&
        manifest !== undefined &&
        typeof read === 'object' &&
        !(read instanceof Error);
      return { location, paths: located ? componentDocuments(manifest, inspection.directories, read) : [] };
    }),
  );
}

const readmeName = /^readme(?:\.md|\.markdown)?$/i;

/**
 * The README of each inspected plugin: the one in its folder, else the repository root's README.md; a file that is
 * missing, binary or too large gives none.
 */
async function readReadmes(
  client: HttpClient,
  batch: readonly Ranked[],
  inspections: Inspected,
): Promise<(string | undefined)[]> {
  const targets = batch.map(({ candidate: { location } }, index) => {
    const inspection = inspections[index];
    if (typeof inspection !== 'object') return undefined;
    const own = inspection.directories.root?.find(({ name, type }) => type === 'blob' && readmeName.test(name));
    if (own !== undefined) return { location, file: own.name };
    return location.path === '' ? undefined : { location: { ...location, path: '' }, file: 'README.md' };
  });
  const wanted = targets.filter((target) => target !== undefined);
  const reads = await readItemFiles(client, wanted, 'file');
  const texts = new Map(wanted.map((target, index) => [target, reads[index]?.file]));
  return targets.map((target) => {
    const file = target === undefined ? undefined : texts.get(target);
    return typeof file === 'object' ? file.text : undefined;
  });
}

/**
 * Inspects a batch of plugins and adds the items they hold to `found` and their manifest licenses to the containers,
 * also those of a plugin refused for its own facts.
 */
function pluginReader(reading: Reading, found: Candidate[], inspectedRoots: Set<string>) {
  const { client, refuse, containers } = reading;
  return async (batch: readonly Ranked[]): Promise<Read[]> => {
    for (const { candidate } of batch) {
      if (candidate.location.path === '') inspectedRoots.add(repositoryId(candidate.location));
    }
    const places = batch.map(
      ({ candidate: { location, id, provenance } }): InspectedPlace => ({ location, container: id, provenance }),
    );
    const inspections = await inspectPlaces(
      client,
      places.map((place) => place.location),
    );
    const manifests = inspections.map((inspection) =>
      typeof inspection === 'object' ? readManifest(inspection.files) : undefined,
    );
    // Only a plugin that gets a record has its component locations read, and its skills found there.
    const readable = batch.map(({ candidate }, index) => {
      const manifest = manifests[index];
      return candidate.source !== undefined && manifest?.success === true ? manifest.data : undefined;
    });
    const [components, readmes] = await Promise.all([
      readPluginComponents(client, batch, inspections, readable),
      readReadmes(client, batch, inspections),
    ]);
    const items = readable.map((manifest, index) => {
      const read = components[index];
      return manifest !== undefined && typeof read === 'object' && !(read instanceof Error)
        ? componentItems(manifest, read)
        : undefined;
    });
    // A plugin refused for its component reads holds no skills.
    const held = inspections.map((inspection, index) => {
      const read = components[index];
      return read === 'too-large' || read instanceof Error ? undefined : inspection;
    });
    found.push(
      ...unshare({ inspections, found: placeItems(places, held, refuse, { components: items }) }, batch, containers),
    );
    const unbuilt = batch.map((plugin, index) =>
      pluginInput(
        plugin,
        { inspection: inspections[index], manifest: manifests[index], read: components[index], readme: readmes[index] },
        reading,
      ),
    );
    return buildRecords(reading, unbuilt);
  };
}

/** What a plugin's record is built from, after its manifest license is recorded for the items it holds. */
function pluginInput(
  { candidate, facts }: Ranked,
  {
    inspection,
    manifest,
    read,
    readme,
  }: {
    inspection: Inspected[number];
    manifest: ReturnType<typeof readManifest> | undefined;
    read: ComponentRead | undefined;
    readme: string | undefined;
  },
  { refuse, containers }: Reading,
): Unbuilt | 'refused' | undefined {
  const { source } = candidate;
  if (inspection === 'too-large') return 'refused';
  if (inspection === undefined) return undefined;
  containers.licenses.set(candidate.id, manifestLicense(inspection.files, candidate.entryLicense));
  if (source === undefined || manifest === undefined || read === undefined) return undefined;
  if (read === 'too-large') {
    refuse(candidate.id, new Error(tooLarge));
    return 'refused';
  }
  if (read instanceof Error) {
    refuse(candidate.id, new Error(`a component location cannot be read: ${read.message}`));
    return 'refused';
  }
  // A manifest that is no JSON object gets the plugin no record.
  if (!manifest.success) {
    refuse(candidate.id, manifest.error);
    return 'refused';
  }
  return {
    input: { kind: 'plugin', candidate, facts, inspection, manifest: manifest.data, components: read, source, readme },
    location: candidate.location,
    licenseFiles: licenseFileNames(inspection.directories.root),
  };
}

function skillInput(
  { candidate, facts }: Ranked,
  { location, read }: { location: GitHubLocation; read: ItemFile | RequestError | undefined },
  refuse: Refuse,
): Unbuilt | 'refused' | undefined {
  if (read instanceof RequestError) {
    refuse(candidate.id, read);
    return 'refused';
  }
  if (read?.file === 'too-large') {
    refuse(candidate.id, new Error(tooLarge));
    return 'refused';
  }
  const text = read?.file.text;
  if (read === undefined || text === undefined) return undefined;
  // An internal skill stays out of the index, as the skills CLI does not show it, and frees its place.
  if (internalSkill(text)) return 'refused';
  const { folders, entries, scripts, tests, licenseFiles } = read;
  return {
    input: {
      kind: 'skill',
      candidate,
      facts,
      text,
      scripts,
      folders,
      entries,
      tests,
      licenseFile: licenseFiles.length > 0,
    },
    location,
    licenseFiles,
  };
}

/**
 * Reads the manifest license of each plugin that holds an item of the batch and that no inspection read, such as a
 * plugin outside the selection whose marketplace entry lists items.
 */
async function readManifestLicenses({ client, containers }: Reading, batch: readonly Ranked[]): Promise<void> {
  const { locations, entryLicenses, licenses } = containers;
  const unread = new Set(
    batch.flatMap(({ candidate: { container } }) =>
      container === undefined || licenses.has(container) ? [] : [container],
    ),
  );
  const plugins = [...unread].flatMap((id) => {
    const location = locations.get(id);
    return location === undefined ? [] : [{ id, location }];
  });
  const paths = Object.entries(manifestPaths);
  const reads = await readItemFiles(
    client,
    plugins.flatMap(({ location }) => paths.map(([, file]) => ({ location, file }))),
    'file',
  );
  for (const [index, { id }] of plugins.entries()) {
    const files = paths.map(([key], at) => ({ key, file: reads[index * paths.length + at]?.file }));
    const texts = files.flatMap(({ key, file }) =>
      file === undefined || file === 'too-large' || file.text === undefined ? [] : [[key, file.text]],
    );
    // As in an inspection, only a cut Claude Code manifest refuses the plugin's items.
    const cut = files.some(({ key, file }) => key === 'manifest' && file === 'too-large');
    licenses.set(id, cut ? 'too-large' : manifestLicense(Object.fromEntries(texts), entryLicenses.get(id)));
  }
}

/** The skill's folder, with `HEAD` read at the head the facts named, the one `ratedCommit` and the pinned install name. */
function ratedLocation({ candidate: { location }, facts: { maintenance } }: Ranked): GitHubLocation {
  return location.ref === 'HEAD' && maintenance !== undefined ? { ...location, ref: maintenance.headSha } : location;
}

/** Reads a batch of skills' SKILL.md, folders and license file, and builds their records. */
function skillReader(reading: Reading) {
  return async (batch: readonly Ranked[]): Promise<Read[]> => {
    const reads = batch.map((item) => ({ item, location: ratedLocation(item) }));
    const [files] = await Promise.all([
      readSkillFiles(
        reading.client,
        reads.map(({ location }) => ({ location, file: 'SKILL.md' })),
      ),
      readManifestLicenses(reading, batch),
    ]);
    for (const [index, { candidate }] of batch.entries()) {
      const read = files[index];
      const file = read instanceof RequestError ? undefined : read?.file;
      if (file !== undefined && file !== 'too-large' && file.text !== undefined)
        reading.skillTexts.set(summarySourceKey('skill', candidate.id), file.text);
    }
    return buildRecords(
      reading,
      reads.map(({ item, location }, index) => skillInput(item, { location, read: files[index] }, reading.refuse)),
    );
  };
}

const extensionManifestFile = 'cedarloom-extension.json';

function extensionInput(
  { candidate, facts }: Ranked,
  { location, read }: { location: GitHubLocation; read: ItemFile | undefined },
  refuse: Refuse,
): Unbuilt | 'refused' {
  if (read?.file === 'too-large') {
    refuse(candidate.id, new Error(tooLarge));
    return 'refused';
  }
  const manifest = read?.file.text;
  if (read === undefined || manifest === undefined) {
    refuse(candidate.id, new Error(`no ${extensionManifestFile} in its folder`));
    return 'refused';
  }
  return { input: { kind: 'extension', candidate, facts, manifest }, location, licenseFiles: read.licenseFiles };
}

/** Reads a batch of extensions' `cedarloom-extension.json` and license files, and builds their records. */
function extensionReader(reading: Reading) {
  return async (batch: readonly Ranked[]): Promise<Read[]> => {
    const reads = batch.map((item) => ({ item, location: ratedLocation(item) }));
    const files = await readItemFiles(
      reading.client,
      reads.map(({ location }) => ({ location, file: extensionManifestFile })),
      'file',
    );
    return buildRecords(
      reading,
      reads.map(({ item, location }, index) => extensionInput(item, { location, read: files[index] }, reading.refuse)),
    );
  };
}

/**
 * Reads the facts of each repository the sources list and topic search found, excluded ones too, as their current name
 * keeps an exclusion under the old name.
 */
function readListedFacts(
  client: HttpClient,
  fromSources: readonly Candidate[],
  topicRepositories: readonly Repository[],
  { runAt }: CollectOptions,
) {
  const listed = mergeCandidates(fromSources).merged;
  const repositories = [...repositoriesOf(listed), ...topicRepositories];
  return readFacts(client, uniqueRepositories(repositories), runAt.slice(0, 10));
}

/** The repositories of the located candidates. */
function repositoriesOf(candidates: readonly Candidate[]): Repository[] {
  return uniqueRepositories(candidates.filter(isLocated).map(({ location }) => location));
}

/** Each topic repository GitHub found as a place to inspect, under its current name. */
function topicPlaces(
  topicRepositories: readonly Repository[],
  { facts, renames }: { facts: ReadonlyMap<string, RepositoryFacts>; renames: Renames },
) {
  return topicRepositories
    .map((repository) => currentRepository(repository, renames))
    .filter((repository) => facts.has(repositoryId(repository)))
    .map(
      (repository): InspectedPlace => ({
        location: { ...repository, path: '', ref: 'HEAD' },
        provenance: ['github'],
      }),
    );
}

/**
 * The plugin that holds the items of a topic repository: the one listed at its root or, with none listed, the
 * repository when it holds a plugin manifest, whose license is added to the containers; with several listed there, the
 * root's manifest license is recorded as a shared folder's.
 */
function topicHolder(
  { locations, licenses, folders }: Containers,
  location: GitHubLocation,
  { files }: Inspection,
): string | Holder | undefined {
  const id = repositoryId(location);
  // A listed plugin at the repository root keeps its own location and pin, whose manifest its reading records.
  const listed = folders.get(id);
  if (listed === undefined) {
    if (files.manifest === undefined) return undefined;
    locations.set(id, location);
    licenses.set(id, manifestLicense(files, undefined));
    return id;
  }
  return sole(listed) ?? { location, license: manifestLicense(files, undefined) };
}

/**
 * The topic repositories' inspections and the items they hold, before any is given the plugin that holds it; of a
 * repository whose marketplace file passes the size cap, only the marketplace is refused, unless a source adapter, which
 * reads it under a larger cap, returned it.
 */
async function inspectTopics(
  client: HttpClient,
  refuse: Refuse,
  {
    topicRepositories,
    fromSources,
    facts,
    renames,
  }: {
    topicRepositories: readonly Repository[];
    fromSources: readonly Candidate[];
    facts: ReadonlyMap<string, RepositoryFacts>;
    renames: Renames;
  },
) {
  const places = topicPlaces(topicRepositories, { facts, renames });
  const marketplaces = currentNames(fromSources, renames).filter(({ kind }) => kind === 'marketplace');
  const sourced = new Set(marketplaces.map(({ id }) => id));
  const inspections = await inspectPlaces(
    client,
    places.map((place) => place.location),
  );
  for (const [index, { location }] of places.entries()) {
    const inspection = inspections[index];
    const id = repositoryId(location);
    if (typeof inspection === 'object' && inspection.marketplaceTooLarge === true && !sourced.has(id))
      refuse(id, new Error(tooLarge));
  }
  return { places, inspections, found: placeItems(places, inspections, refuse) };
}

/**
 * The items found in the topic repositories, with the plugin that holds them as their container, like a listed plugin's;
 * the plugin of a one-plugin marketplace and the items its entry lists keep the ids and container of their listing.
 */
function topicItems(containers: Containers, { places, inspections, found }: Awaited<ReturnType<typeof inspectTopics>>) {
  const holders = new Map<string, string | Holder>();
  for (const [index, { location }] of places.entries()) {
    const inspection = inspections[index];
    const holder = typeof inspection === 'object' ? topicHolder(containers, location, inspection) : undefined;
    if (holder !== undefined) holders.set(repositoryId(location), holder);
  }
  for (const candidate of found) {
    const holder = candidate.location === undefined ? undefined : holders.get(repositoryId(candidate.location));
    if (isListing(candidate) || candidate.kind === 'marketplace' || holder === undefined) continue;
    if (typeof holder === 'string') candidate.container = holder;
    else share(containers.shared, candidate.id, holder);
  }
  return found;
}

/** A plugin a marketplace entry names or an item it lists, as opposed to an item found in a folder. */
function isListing({ kind, listedIn }: Candidate): boolean {
  return kind === 'plugin' || (kind !== 'marketplace' && listedIn.length > 0);
}

/**
 * The records of the most starred listed plugins and, outside those places, of every plugin of the makers' repositories
 * and of a one-plugin marketplace; the items each plugin holds are added to `found`.
 */
async function pluginRecords(
  reading: Reading,
  {
    listed,
    facts,
    found,
    inspectedRoots,
    soleListings,
  }: {
    listed: readonly Located[];
    facts: ReadonlyMap<string, RepositoryFacts>;
    found: Candidate[];
    inspectedRoots: Set<string>;
    soleListings: ReadonlySet<string>;
  },
): Promise<ItemRecord[]> {
  // A one-plugin marketplace gets no record of its own, so its plugin is listed whatever its rank, like the makers'.
  const unranked = ({ location, listedIn }: Located) =>
    isFromMakers(location) || listedIn.some((id) => soleListings.has(id));
  const others = listed.filter((candidate) => !unranked(candidate));
  const [selected, own] = await Promise.all([
    fill(ranked(others, 'plugin', facts), perKind, pluginReader(reading, found, inspectedRoots)),
    fill(
      ranked(listed.filter(unranked), 'plugin', facts),
      Number.POSITIVE_INFINITY,
      pluginReader(reading, found, inspectedRoots),
    ),
  ]);
  return [...selected, ...own];
}

/** The ids of the marketplaces that list one plugin, which is listed unranked. */
function oneEntryMarketplaces(candidates: readonly Candidate[]): Set<string> {
  return new Set(
    candidates.flatMap(({ kind, id, pluginCount }) => (kind === 'marketplace' && pluginCount === 1 ? [id] : [])),
  );
}

/** True when `id` sits inside (or at) any folder where a listed plugin lives, so its manifest must be inspected. */
function underListedPlugin(id: string, folders: ReadonlyMap<string, readonly string[]>): boolean {
  const segments = id.split('.');
  for (let depth = 3; depth <= segments.length; depth += 1) {
    if (folders.has(segments.slice(0, depth).join('.'))) return true;
  }
  return false;
}

/**
 * Keeps previously published skills not already discovered in this run when their container manifest can still be
 * verified: standalone skills (excluding shared-folder manifest ones and any sitting under a listed plugin folder),
 * skills of currently listed plugins, and skills whose container is their own repository root (registered so
 * `readManifestLicenses` checks its manifest, unless the root now holds a listed plugin).
 */
function retainablePrevious(
  previousCurrent: readonly Located[],
  {
    discoveredIds,
    sharedManifestIds,
    containers,
  }: {
    discoveredIds: ReadonlySet<string>;
    sharedManifestIds: ReadonlySet<string>;
    containers: Containers;
  },
): Located[] {
  const kept: Located[] = [];
  for (const candidate of previousCurrent) {
    if (discoveredIds.has(candidate.id) || sharedManifestIds.has(candidate.id)) continue;
    const { container, location } = candidate;
    if (container === undefined) {
      if (underListedPlugin(candidate.id, containers.folders)) continue;
    } else if (!containers.locations.has(container)) {
      if (container !== repositoryId(location) || containers.folders.has(container)) continue;
      containers.locations.set(container, { ...location, path: '' });
    }
    kept.push(candidate);
  }
  return kept;
}

interface SkillSelection {
  others: readonly Located[];
  facts: ReadonlyMap<string, RepositoryFacts>;
  board: SkillsShBoard;
  previousIds: ReadonlySet<string>;
  skillsShRanks: ReadonlyMap<string, number>;
  skillsShOnlyIds: ReadonlySet<string>;
}

/**
 * Selects non-makers skills: retains all previously published live skills up to `perSkill`, adds up to
 * `newSkillsShPerRun` new skills from skills.sh in board order (skipping mirrors of already-retained
 * skills), and fills up to `perGitHubSkills` baseline places in turns by repository stars when fewer are retained.
 */
async function selectSkills(
  reading: Reading,
  { others, facts, board, previousIds, skillsShRanks, skillsShOnlyIds }: SkillSelection,
): Promise<ItemRecord[]> {
  const skillList = ranked(others, 'skill', facts);
  const readSkills = skillReader(reading);
  const attempted = new Set<string>();
  const readBatch = (batch: readonly Ranked[]) => {
    for (const { candidate } of batch) attempted.add(candidate.id);
    return readSkills(batch);
  };
  const retained = skillList.filter(({ candidate }) => previousIds.has(candidate.id));
  const retainedRecords = await fill(retained, perSkill, readBatch);
  const retainedIdSet = new Set(retainedRecords.map(({ id }) => id));
  const retainedKeys = new Set(
    retained.flatMap(({ candidate }) => {
      if (!retainedIdSet.has(candidate.id)) return [];
      const key = skillsShCandidateKey(candidate, board);
      return key === undefined ? [] : [key];
    }),
  );
  const newSkillsSh = skillList
    .filter(({ candidate }) => {
      if (previousIds.has(candidate.id) || !skillsShRanks.has(candidate.id)) return false;
      const key = skillsShCandidateKey(candidate, board);
      return key === undefined || !retainedKeys.has(key);
    })
    .toSorted(
      (first, second) => (skillsShRanks.get(first.candidate.id) ?? 0) - (skillsShRanks.get(second.candidate.id) ?? 0),
    );
  const skillsShLimit = Math.min(newSkillsShPerRun, Math.max(0, perSkill - retainedRecords.length));
  const skillsShRecords = await fill(newSkillsSh, skillsShLimit, readBatch);
  const newGitHub = skillList.filter(
    ({ candidate }) =>
      !previousIds.has(candidate.id) && !skillsShOnlyIds.has(candidate.id) && !attempted.has(candidate.id),
  );
  const remaining = Math.max(0, perSkill - retainedRecords.length - skillsShRecords.length);
  const topicSlots = Math.min(remaining, Math.max(0, perGitHubSkills - retainedRecords.length));
  const topicRecords = await fill(inTurns(newGitHub), topicSlots, readBatch);
  return [...retainedRecords, ...skillsShRecords, ...topicRecords];
}

/**
 * The run's records: the selected plugins, the retained and newly selected skills, and every skill and extension of the
 * makers' repositories outside those places; a refused item frees its place, and a built plugin the candidates no longer
 * hold has no record.
 */
async function itemRecords(
  reading: Reading,
  {
    candidates,
    facts,
    plugins,
    board,
    renames,
    previousIds,
    skillsShRanks,
    skillsShOnlyIds,
  }: {
    candidates: readonly Located[];
    facts: ReadonlyMap<string, RepositoryFacts>;
    plugins: readonly ItemRecord[];
    board: SkillsShBoard;
    renames: Renames;
    previousIds: ReadonlySet<string>;
    skillsShRanks: ReadonlyMap<string, number>;
    skillsShOnlyIds: ReadonlySet<string>;
  },
): Promise<ItemRecord[]> {
  // A plugin the final merge refused for its id loses the record built before items of the other kinds joined.
  const survivors = new Set(candidates.flatMap(({ kind, id }) => (kind === 'plugin' ? [id] : [])));
  const shown = plugins.filter(({ id }) => survivors.has(id));
  const { makers, others } = byMakers(candidates, renames);
  const [skills, makersSkills, extensions] = await Promise.all([
    selectSkills(reading, { others, facts, board, previousIds, skillsShRanks, skillsShOnlyIds }),
    fill(ranked(makers, 'skill', facts), Number.POSITIVE_INFINITY, skillReader(reading)),
    fill(ranked(makers, 'extension', facts), Number.POSITIVE_INFINITY, extensionReader(reading)),
  ]);
  return [...shown, ...skills, ...makersSkills, ...extensions];
}

/** The records with their summaries, reusing skill texts already read and reading the rest next to repo descriptions. */
function withSummaries(
  { client, skillTexts }: Reading,
  records: readonly ScoredRecord[],
  facts: ReadonlyMap<string, RepositoryFacts>,
  { summaries, previous, summariesFrom, runAt, log }: CollectOptions,
) {
  return summarize(records, {
    settings: summaries,
    previous,
    summariesFrom,
    generatedAt: runAt,
    readSources: (items) => readSummarySources(client, items, skillTexts),
    describe: ({ location }) => facts.get(repositoryId(location))?.description,
    readCapabilities,
    log,
  });
}

/** Leaves out, with a log line, a candidate that points into a makers' repository off its default branch head. */
function fromMakersOrOthers(log: (line: string) => void): (candidate: Candidate) => boolean {
  return (candidate) => {
    if (!pinsMakersRepository(candidate)) return true;
    log(`${candidate.id}: left out, it points into the makers' repository off its default branch head`);
    return false;
  };
}

/** The candidates under their current names, guarded again, as a listing may name a makers' repository by an old name. */
function underCurrentNames(candidates: readonly Candidate[], renames: Renames, log: (line: string) => void) {
  return currentNames(candidates, renames).filter(fromMakersOrOthers(log));
}

/** The repositories to inspect at their root: those topic search finds and the makers', none of them excluded. */
async function topicSearch(client: HttpClient, { topics, excluded }: CollectOptions, refuse: Refuse) {
  // The makers' repositories are inspected at their root like a topic repository, whether topic search finds them or not.
  const searched = identified(await searchTopics(client, topics, perTopic), refuse);
  // An excluded repository found by topic is not inspected, so the items it holds stay out too.
  return uniqueRepositories([...searched, ...makersRepositories]).filter(
    (repository) => !excluded.has(repositoryId(repository)),
  );
}

/**
 * The source candidates with the plugin of each topic repository's one-plugin marketplace and the items its entry lists,
 * after adding the facts and current name of a repository such a plugin lives in that no other candidate named; each
 * repository goes by its current name, so the listings of a renamed one join.
 */
async function withTopicListings(
  client: HttpClient,
  { runAt, log }: CollectOptions,
  {
    fromSources,
    topics,
    facts,
    renames,
  }: {
    fromSources: readonly Candidate[];
    topics: { found: readonly Candidate[] };
    facts: Map<string, RepositoryFacts>;
    renames: Renames;
  },
): Promise<Candidate[]> {
  const topicListings = topics.found.filter(isListing);
  const elsewhere = uniqueRepositories(topicListings.filter(isLocated).map(({ location }) => location)).filter(
    (repository) => !facts.has(repositoryId(repository)) && !renames.has(repositoryId(repository)),
  );
  const read = await readFacts(client, elsewhere, runAt.slice(0, 10));
  for (const [id, found] of read.facts) facts.set(id, found);
  for (const [id, current] of read.renames) renames.set(id, current);
  return joinRootPlugins(underCurrentNames([...fromSources, ...topicListings], renames, log));
}

/**
 * The run's candidates merged; a candidate left out for its id is refused once per kind, id and reason, unlogged when
 * excluded, as the log would name it.
 */
function mergedRun(candidates: readonly Candidate[], excluded: Exclusions, refuse: Refuse): Candidate[] {
  const { merged, collisions } = mergeCandidates(candidates.filter(({ kind }) => kind !== 'marketplace'));
  const refused = new Set<string>();
  for (const { candidate, detail } of collisions) {
    const key = `${candidate.kind} ${candidate.id} ${detail}`;
    if (refused.has(key) || applyExclusions([candidate], excluded).length === 0) continue;
    refuse(candidate.id, new Error(detail));
    refused.add(key);
  }
  return merged;
}

/** Inspects skills.sh repositories not already inspected at root (without parsing marketplace files) and returns canonical matched skills. */
async function inspectSkillsSh(
  client: HttpClient,
  refuse: Refuse,
  containers: Containers,
  {
    board,
    topicRepositories,
    inspectedRoots,
    excluded,
    facts,
    renames,
    log,
  }: {
    board: SkillsShBoard;
    topicRepositories: readonly Repository[];
    inspectedRoots: ReadonlySet<string>;
    excluded: Exclusions;
    facts: ReadonlyMap<string, RepositoryFacts>;
    renames: Renames;
    log: (line: string) => void;
  },
): Promise<Located[]> {
  const covered = new Set([
    ...topicRepositories.map((repository) => repositoryId(currentRepository(repository, renames))),
    ...inspectedRoots,
  ]);
  const extra = board.repositories.filter((repository) => {
    const id = repositoryId(currentRepository(repository, renames));
    return !covered.has(id) && !excluded.has(id);
  });
  if (extra.length === 0) return [];
  const places = topicPlaces(extra, { facts, renames });
  const inspections = await inspectPlaces(
    client,
    places.map((place) => place.location),
  );
  const raw = placeItems(places, inspections, refuse, { extract: skillCandidates });
  const items = topicItems(containers, { places, inspections, found: underCurrentNames(raw, renames, log) });
  return matchSkillsSh(items.filter(isLocated), board).matched;
}

function buildReport(
  options: CollectOptions,
  data: {
    requests: number;
    refused: number;
    excluded: number;
    kept: readonly Candidate[];
    records: readonly ItemRecord[];
    summaries: RunReport['summaries'];
    board: SkillsShBoard;
    unreadPages: number;
  },
): RunReport {
  return {
    format: 'directory-run-report',
    schemaVersion: 17,
    runAt: options.runAt,
    requests: data.requests,
    refused: data.refused,
    excluded: data.excluded,
    discovered: countByKind(data.kept),
    items: countByKind(data.records),
    summaries: data.summaries,
    skillsSh: {
      entries: data.board.entries.length,
      ...(data.board.unread === undefined ? {} : { unread: data.board.unread }),
      unreadPages: data.unreadPages,
    },
    lineFlags: lineFlagReport(data.records),
    pluginFlags: pluginFlagCounts(data.records),
    ...(options.latestAuditRun === undefined ? {} : { auditRun: options.latestAuditRun }),
  };
}

/** The count of plugins each flag of the checks of instruction text was raised for. */
function pluginFlagCounts(records: readonly ItemRecord[]): RunReport['pluginFlags'] {
  const plugins = records.filter(({ kind }) => kind === 'plugin');
  return runReport.shape.pluginFlags.parse(
    Object.fromEntries(
      instructionFlags.map((flag) => [
        flag,
        plugins.filter(({ value }) => value.flags.some((held) => held === flag)).length,
      ]),
    ),
  );
}

/** The count of items each line check flagged and, per flagged item, where it matched. */
function lineFlagReport(records: readonly ItemRecord[]): RunReport['lineFlags'] {
  const flagged = records.flatMap(({ id, findings }) => findings.map((finding) => Object.assign({ id }, finding)));
  const counts = Object.fromEntries(
    lineFlags.map((flag) => [flag, flagged.filter((finding) => finding.flag === flag).length]),
  );
  return lineFlagRun.parse({ counts, flagged });
}

/** Reads the sources, topic search, previous skills and repository facts before plugin and skill inspection. */
async function discoverRun(client: HttpClient, options: CollectOptions, refuse: Refuse, counter: { refused: number }) {
  const { log } = options;
  const [results, skillsSh] = await Promise.all([
    Promise.all(options.adapters.map((adapter) => adapter.collect(client, log))),
    readSkillsSh(options.skillsShClient, log),
  ]);
  counter.refused += results.reduce((sum, result) => sum + result.refused, 0) + skillsSh.refused;
  const fromSources = results.flatMap((result) => result.candidates).filter(fromMakersOrOthers(log));
  const previousSkills = readPreviousSkills(options.previous, log);
  const topicRepositories = await topicSearch(client, options, refuse);
  const skillsShRepos = skillsSh.repositories.filter((repository) => !options.excluded.has(repositoryId(repository)));
  const factRepos = [...topicRepositories, ...skillsShRepos, ...repositoriesOf(previousSkills.candidates)];
  const { facts, renames } = await readListedFacts(client, fromSources, factRepos, options);
  const inspected = await inspectTopics(client, refuse, { topicRepositories, fromSources, facts, renames });
  const topics = { ...inspected, found: inspected.found.filter(fromMakersOrOthers(log)) };
  const sourced = await withTopicListings(client, options, { fromSources, topics, facts, renames });
  const { merged } = mergeCandidates(sourced);
  const excluded = withEarlierNames(options.excluded, renames);
  const listed = applyExclusions(merged, excluded).filter(isLocated);
  const containers = listedContainers(listed, merged);
  return {
    board: currentSkillsSh(skillsSh, renames),
    previousSkills,
    topicRepositories,
    facts,
    renames,
    topics,
    sourced,
    excluded,
    listed,
    containers,
  };
}

function mergeWithPrevious(
  { previousSkills, sourced, excluded, renames, containers }: Awaited<ReturnType<typeof discoverRun>>,
  {
    found,
    topicFound,
    skillsShFound,
    refuse,
    log,
  }: {
    found: readonly Candidate[];
    topicFound: readonly Candidate[];
    skillsShFound: readonly Located[];
    refuse: Refuse;
    log: (line: string) => void;
  },
) {
  const discoveredItems = [...sourced, ...found, ...topicFound, ...skillsShFound];
  const previousCurrent = underCurrentNames(previousSkills.candidates, renames, log).filter(isLocated);
  const sharedManifestIds = new Set([...previousSkills.sharedManifestIds].map((id) => currentId(id, renames)));
  const previousOnly = retainablePrevious(previousCurrent, {
    discoveredIds: new Set(
      discoveredItems.flatMap(({ kind, id }) => (kind === 'skill' || kind === 'marketplace' ? [id] : [])),
    ),
    sharedManifestIds,
    containers,
  });
  const all = mergedRun([...discoveredItems, ...previousOnly], excluded, refuse);
  const kept = applyExclusions(all, excluded);
  const nonSkillsShIds = new Set([...sourced, ...found, ...topicFound].map(({ id }) => id));
  return {
    all,
    kept,
    located: kept.filter(isLocated),
    previousIds: new Set(previousCurrent.map(({ id }) => id)),
    skillsShOnlyIds: new Set(skillsShFound.flatMap(({ id }) => (nonSkillsShIds.has(id) ? [] : [id]))),
  };
}

async function inspectAndSelect(
  reading: Reading,
  discovered: Awaited<ReturnType<typeof discoverRun>>,
  log: (line: string) => void,
) {
  const { board, facts, renames, topics, sourced, listed, containers } = discovered;
  const found: Candidate[] = [];
  const inspectedRoots = new Set<string>();
  const topicFound = topicItems(containers, { ...topics, found: underCurrentNames(topics.found, renames, log) });
  const soleListings = oneEntryMarketplaces([...sourced, ...topicFound]);
  const plugins = await pluginRecords(reading, { listed, facts, found, inspectedRoots, soleListings });
  const skillsShFound = await inspectSkillsSh(reading.client, reading.refuse, containers, {
    ...discovered,
    inspectedRoots,
    log,
  });
  const merged = mergeWithPrevious(discovered, { found, topicFound, skillsShFound, refuse: reading.refuse, log });
  // Tag every skill candidate listed on skills.sh with `skills-sh` provenance so meta.json and records name the source.
  const located = merged.located.map((candidate) =>
    candidate.kind === 'skill' &&
    skillsShCandidateKey(candidate, board) !== undefined &&
    !candidate.provenance.includes('skills-sh')
      ? { ...candidate, provenance: [...candidate.provenance, 'skills-sh' as const] }
      : candidate,
  );
  const built = await itemRecords(reading, {
    candidates: located,
    facts,
    plugins,
    board,
    renames,
    previousIds: merged.previousIds,
    skillsShRanks: matchSkillsSh(located, board).rankById,
    skillsShOnlyIds: merged.skillsShOnlyIds,
  });
  return { all: merged.all, kept: merged.kept, built };
}

const previousSignals = z.looseObject({ signals: z.looseObject({ installs: count.optional() }) });

/**
 * The installs of the skill's published record, under its id or else an earlier name of its repository, kept while its
 * skills.sh page could not be read.
 */
function previousInstalls(previous: DataFiles, ids: readonly string[]): number | undefined {
  const text = ids.map((id) => previous.get(`records/skill/${id}.json`)).find((found) => found !== undefined);
  return text === undefined ? undefined : previousSignals.parse(JSON.parse(text)).signals.installs;
}

const publishedRows = z.object({
  items: z.array(z.object({ kind: z.string(), id: z.string(), installs: count.optional() })),
});

/** The installs of the published index rows by the current id of each skill, kept while the skills.sh board is unread. */
function publishedInstalls(previous: DataFiles, renames: Renames): Map<string, number> {
  const text = previous.get('index.json');
  if (text === undefined) return new Map();
  return new Map(
    publishedRows
      .parse(JSON.parse(text))
      .items.flatMap(({ kind, id, installs }) =>
        kind === 'skill' && installs !== undefined ? [[currentId(id, renames), installs] as const] : [],
      ),
  );
}

const previousLastCommit = z.looseObject({ itemLastCommit: z.iso.date().optional() });

/** The last commit date of the item's published record, under its id or an earlier name, kept while GitHub refuses its read. */
function publishedLastCommit(previous: DataFiles, paths: readonly string[]): string | undefined {
  const text = paths.map((path) => previous.get(path)).find((found) => found !== undefined);
  return text === undefined ? undefined : previousLastCommit.parse(JSON.parse(text)).itemLastCommit;
}

/**
 * The scored records with their last commits, rating changes, summaries and skills.sh installs, and the extension
 * records with their last commits; the installs go through their own client and so are read while GitHub and the
 * summary model answer, and one failure stops the other.
 */
async function summarizedWithInstalls(
  reading: Reading,
  built: readonly ItemRecord[],
  { facts, renames }: Awaited<ReturnType<typeof discoverRun>>,
  options: CollectOptions,
) {
  const { client } = reading;
  const failed = new AbortController();
  const earlier = earlierNames(renames);
  try {
    const [{ records: summarized, run: summaries, extensions }, { installs, unreadPages }] = await Promise.all([
      withLastCommits(client, built, {
        runDate: options.runAt.slice(0, 10),
        published: ({ kind, id, repository }) =>
          publishedLastCommit(
            options.previous,
            idsUnderEveryName(id, repository, earlier).map((name) => `records/${kind}/${name}.json`),
          ),
      }).then(async (dated) => {
        // No rubric rates an extension and no summary describes one.
        const rated = await withRatingChanges(client, dated.filter(isScored), { previous: options.previous, renames });
        const unscored = dated.filter((record): record is ExtensionItem => record.kind === 'extension');
        return { ...(await withSummaries(reading, rated, facts, options)), extensions: unscored };
      }),
      readSkillInstalls(options.skillsShClient, built.filter(isScored), options.log, failed.signal),
    ]);
    const runDate = options.runAt.slice(0, 10);
    const installed = summarized.map((record) => {
      if (record.kind !== 'skill') return record;
      const shown =
        installs.get(record.id) ??
        previousInstalls(options.previous, idsUnderEveryName(record.id, record.repository, earlier));
      return shown === undefined ? record : withInstalls(record, shown, runDate);
    });
    return { installed, summaries, extensions, unreadPages };
  } catch (error) {
    failed.abort();
    throw error;
  }
}

/** The records whose text has a current audit with answers, scored again with them. */
function withCurrentAudits(
  records: readonly ScoredRecord[],
  audits: ReadonlyMap<string, AuditFile>,
  runDate: string,
  log: (line: string) => void,
): ScoredRecord[] {
  const audited = records.map((record) => {
    const audit = currentAudit(record, audits);
    const answers = audit === undefined ? undefined : recordAudit(audit);
    return answers === undefined ? record : withAudit(record, answers, runDate);
  });
  const judged = audited.filter(({ value }) => value.audit !== undefined).length;
  log(`collect: ${judged} of ${records.length} items have a current audit`);
  return audited;
}

/** The records with their current audits, after the audit step asked for the missing ones where the run has one. */
async function auditedRecords(records: readonly ScoredRecord[], options: CollectOptions, runDate: string) {
  const { audits, run: auditRun } =
    options.audit === undefined
      ? { audits: options.audits, run: undefined }
      : await auditRecords(records, options.audits, options.audit);
  return { audited: withCurrentAudits(records, audits, runDate, options.log), audits, auditRun };
}

/** Reads every source, inspects the selected items on GitHub and returns the run report and the data files. */
export async function collect(
  client: HttpClient,
  options: CollectOptions,
): Promise<{
  report: RunReport;
  files: Map<string, string>;
  audits: ReadonlyMap<string, AuditFile>;
  auditRun: AuditRun | undefined;
}> {
  const { log, runAt, previous, latestAuditRun } = options;
  const runDate = runAt.slice(0, 10);
  const counter = { refused: 0 };
  const refuse = refusalLogger(log, counter);
  const discovered = await discoverRun(client, options, refuse, counter);
  const { board, facts, containers, renames } = discovered;
  const reading: Reading = {
    client,
    refuse,
    build: recordBuilder(runDate, refuse, { containers, previous, makers: currentMakersIds(renames) }),
    containers,
    skillTexts: new Map(),
  };
  const { all, kept, built } = await inspectAndSelect(reading, discovered, log);
  const { installed, extensions, ...read } = await summarizedWithInstalls(reading, built, discovered, options);
  const { audited: judged, audits, auditRun } = await auditedRecords(installed, options, runDate);
  const audited = [...judged, ...extensions].map((record) => withCategory(record, options.categories, runDate));
  const report = buildReport(options, {
    requests: client.requests + options.skillsShClient.requests,
    refused: counter.refused,
    excluded: all.length - kept.length,
    kept,
    records: audited,
    board,
    ...read,
  });
  // An unread board keeps the installs the published index holds.
  const installs = board.unread === undefined ? boardInstalls(judged, board) : publishedInstalls(previous, renames);
  return {
    report,
    files: dataFiles(audited, facts, { previous, runDate, installs, auditRun: latestAuditRun }),
    audits,
    auditRun,
  };
}

/** What the run read of skills.sh, and what it kept of the last published figures instead. */
function skillsShLine({ entries, unread, unreadPages }: RunReport['skillsSh']): string {
  const board = unread === undefined ? `${entries} skills listed` : 'front page unread, last published figures kept';
  return `skills.sh: ${board}, ${unreadPages} repository pages unread`;
}

export function summaryLine({
  items,
  discovered,
  excluded,
  refused,
  requests,
  summaries,
  skillsSh,
}: RunReport): string {
  const counts = listedKinds.map((kind) => `${items[kind]} of ${discovered[kind]} ${kind}`).join(', ');
  const { calls, generated, gained, reused, kept, dropped, truncated, stopped } = summaries;
  const summaryCounts = `summaries: ${generated} generated (${gained} gained), ${reused} reused, ${kept} kept, ${dropped} dropped, ${truncated} truncated in ${calls} calls${stopped === undefined ? '' : `, stopped: ${stopped}`}`;
  return `collect: ${counts} items; ${excluded} excluded, ${refused} refused; ${requests} requests; ${skillsShLine(skillsSh)}; ${summaryCounts}`;
}
