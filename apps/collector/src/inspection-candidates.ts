import { itemName, marketplaceFile, type SourceId } from '@directory/contracts';
import { ZodError } from 'zod';
import type { Candidate } from './candidate.ts';
import { type GitHubLocation, joinPath, locationId, locationLink, repositoryId } from './github-location.ts';
import { analyzeHooks } from './hook-analyzer.ts';
import { jsonText } from './json-text.ts';
import { entryCandidates } from './marketplace-adapter.ts';
import { entrySources } from './marketplace-analyzer.ts';
import type { ComponentItems } from './plugin-analyzer.ts';
import { type DirectoryKey, directoryPaths, hooksPath, type Inspection } from './repository-tree.ts';

/** The place an inspection read: a listed plugin, whose skills and agents it contains, or a topic repository. */
export interface InspectedPlace {
  location: GitHubLocation;
  container?: string;
  provenance: SourceId[];
}

type Refuse = (id: string, error: ZodError) => void;

export type FileKind = 'skill' | 'agent' | 'output-style';

function itemCandidate(place: InspectedPlace, kind: FileKind, path: string, name: string): Candidate {
  const location = { ...place.location, path };
  return {
    kind,
    // The path of a skill's folder or of an agent's or output style's file, which no folder's path can be.
    id: locationId(location),
    name: itemName.parse(name),
    links: { source: locationLink(location) },
    location,
    ...(place.container === undefined ? {} : { container: place.container }),
    listedIn: [],
    provenance: place.provenance,
  };
}

// The folders where the skills CLI looks for skills, besides the ones skills.sh.json names.
const skillFolders: readonly DirectoryKey[] = [
  'skills',
  'curatedSkills',
  'experimentalSkills',
  'systemSkills',
  'claudeSkills',
  'agentsSkills',
];
const agentFolders: readonly DirectoryKey[] = ['agents', 'claudeAgents'];
const outputStyleFolders: readonly DirectoryKey[] = ['outputStyles', 'claudeOutputStyles'];
// A plugin's component locations replace these default folders when they were read.
const componentFolders: ReadonlySet<DirectoryKey> = new Set(['skills', 'agents', 'outputStyles']);

interface ItemPath {
  kind: FileKind;
  path: string;
  name: string;
}

function folderEntries(place: InspectedPlace, { directories }: Inspection, keys: readonly DirectoryKey[]) {
  return keys.flatMap((key) =>
    (directories[key] ?? []).map(({ name, type }) => ({
      name,
      type,
      path: joinPath(place.location.path, directoryPaths[key], name),
    })),
  );
}

/**
 * The subfolders of the skill folders and of the folders skills.sh.json names; a subfolder that is itself one of these
 * folders holds skills and is no skill.
 */
function skillFolderEntries(place: InspectedPlace, inspection: Inspection, keys: readonly DirectoryKey[]) {
  const named = Object.entries(inspection.skillsShFolders ?? {}).flatMap(([folder, entries]) =>
    entries.map(({ name, type }) => ({ name, type, path: joinPath(place.location.path, folder, name) })),
  );
  const containers = new Set([
    ...keys.map((key) => joinPath(place.location.path, directoryPaths[key])),
    ...Object.keys(inspection.skillsShFolders ?? {}).map((folder) => joinPath(place.location.path, folder)),
  ]);
  return [...folderEntries(place, inspection, keys), ...named].filter(
    (entry) => entry.type === 'tree' && !containers.has(entry.path),
  );
}

/** The Markdown files of the folders as items of one kind, named by their file stem. */
function markdownFiles(place: InspectedPlace, inspection: Inspection, keys: readonly DirectoryKey[], kind: FileKind) {
  return folderEntries(place, inspection, keys)
    .filter((entry) => entry.type === 'blob' && entry.name.endsWith('.md'))
    .map(({ path, name }) => ({ kind, path, name: name.slice(0, -'.md'.length) }));
}

/** The items at a plugin's component locations, named by their folder or file stem. */
function componentPaths(place: InspectedPlace, { skills, agents, outputStyles }: ComponentItems): ItemPath[] {
  const item = (kind: FileKind, relative: string, extension = ''): ItemPath => {
    const path = joinPath(place.location.path, relative);
    const base = path.split('/').at(-1) || place.location.repo;
    return { kind, path, name: base.slice(0, base.length - extension.length) };
  };
  return [
    // A skill at the plugin folder would take the plugin's id.
    ...skills.filter((path) => path !== '').map((path) => item('skill', path)),
    ...agents.map((path) => item('agent', path, '.md')),
    ...outputStyles.map((path) => item('output-style', path, '.md')),
  ];
}

/**
 * Each skill folder, agent file and output style file the place holds, as paths and names; the files are read later. A
 * plugin whose component locations were read holds them there, in place of the default folders.
 */
function itemPaths(place: InspectedPlace, inspection: Inspection, components: ComponentItems | undefined): ItemPath[] {
  const keys = (all: readonly DirectoryKey[]) =>
    components === undefined ? all : all.filter((key) => !componentFolders.has(key));
  const skills = skillFolderEntries(place, inspection, keys(skillFolders)).map(({ path, name }) => ({
    kind: 'skill' as const,
    path,
    name,
  }));
  const agents = markdownFiles(place, inspection, keys(agentFolders), 'agent');
  const outputStyles = markdownFiles(place, inspection, keys(outputStyleFolders), 'output-style');
  // A repository that is one skill holds SKILL.md at its root; a marketplace repository keeps its id for the marketplace.
  const rootSkill =
    place.container === undefined &&
    inspection.files.marketplace === undefined &&
    inspection.marketplaceTooLarge !== true &&
    inspection.directories.root?.some((entry) => entry.name === 'SKILL.md' && entry.type === 'blob') === true;
  return [
    ...skills,
    ...agents,
    ...outputStyles,
    ...(components === undefined ? [] : componentPaths(place, components)),
    ...(rootSkill ? [{ kind: 'skill' as const, path: place.location.path, name: place.location.repo }] : []),
  ];
}

/**
 * The marketplace and, when it lists one plugin, that entry's plugin and the skills it lists, as a marketplace of one
 * plugin is shown as that plugin.
 */
function marketplaceCandidates(place: InspectedPlace, text: string, refuse: Refuse): Candidate[] {
  const file = jsonText.pipe(marketplaceFile).parse(text);
  const id = repositoryId(place.location);
  const marketplace: Candidate = {
    kind: 'marketplace',
    id,
    name: file.name,
    links: { source: locationLink(place.location) },
    location: place.location,
    listedIn: [],
    provenance: place.provenance,
    entries: entrySources(file.plugins),
  };
  const [entry, ...others] = file.plugins;
  if (entry === undefined || others.length > 0) return [marketplace];
  const listing = { source: 'github' as const, marketplace: place.location, marketplaceId: id, name: file.name };
  // An entry the contracts refuse refuses only its plugin; the marketplace stays a candidate.
  return [marketplace, ...attempt(`${id} plugins[0]`, refuse, () => entryCandidates(entry, listing)).flat()];
}

/** The hooks file of the place as one item, named after the plugin folder or repository that holds it. */
function hookCandidate(place: InspectedPlace, id: string, text: string): Candidate | undefined {
  const hooks = analyzeHooks(text);
  if (hooks === undefined) return undefined;
  const { location } = place;
  return {
    kind: 'hook',
    id,
    name: itemName.parse(location.path.split('/').at(-1) || location.repo),
    links: { source: locationLink({ ...location, path: joinPath(location.path, hooksPath) }) },
    location,
    ...(place.container === undefined ? {} : { container: place.container }),
    listedIn: [],
    provenance: place.provenance,
    hooks,
  };
}

function attempt<T>(id: string, refuse: Refuse, build: () => T | undefined): T[] {
  try {
    const built = build();
    return built === undefined ? [] : [built];
  } catch (error) {
    if (!(error instanceof ZodError)) throw error;
    refuse(id, error);
    return [];
  }
}

/** The hooks file as an item, refused under its id, or under its repository when the id does not fit one. */
function hookCandidates(place: InspectedPlace, text: string, refuse: Refuse): Candidate[] {
  const { location } = place;
  const [id] = attempt(`${repositoryId(location)} hook`, refuse, () =>
    locationId({ ...location, path: joinPath(location.path, hooksPath) }),
  );
  return id === undefined ? [] : attempt(id, refuse, () => hookCandidate(place, id, text));
}

/**
 * The skills, agents, output styles, hooks file and, at a topic repository's root, the marketplace an inspection found,
 * with the items at the plugin's component locations when they were read.
 */
export function inspectionCandidates(
  place: InspectedPlace,
  inspection: Inspection,
  refuse: Refuse,
  components?: ComponentItems,
): Candidate[] {
  const { marketplace, hooks } = inspection.files;
  const items = [
    ...itemPaths(place, inspection, components).flatMap(({ kind, path, name }) =>
      attempt(`${repositoryId(place.location)} ${kind}`, refuse, () => itemCandidate(place, kind, path, name)),
    ),
    ...(hooks === undefined ? [] : hookCandidates(place, hooks, refuse)),
  ];
  if (marketplace === undefined || place.container !== undefined) return items;
  return [
    ...attempt(repositoryId(place.location), refuse, () => marketplaceCandidates(place, marketplace, refuse)).flat(),
    ...items,
  ];
}
