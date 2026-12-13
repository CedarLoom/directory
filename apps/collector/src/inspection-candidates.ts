import { itemName, marketplaceFile, type SourceId } from '@directory/contracts';
import { ZodError } from 'zod';
import type { Candidate } from './candidate.ts';
import { type GitHubLocation, joinPath, locationId, locationLink, repositoryId } from './github-location.ts';
import { jsonText } from './json-text.ts';
import { claudeCodeFormat, entryCandidates } from './marketplace-adapter.ts';
import type { ComponentItems } from './plugin-analyzer.ts';
import { type DirectoryKey, directoryPaths, type Inspection } from './repository-tree.ts';

/** The place an inspection read: a listed plugin, whose skills it contains, or a topic repository. */
export interface InspectedPlace {
  location: GitHubLocation;
  container?: string;
  provenance: SourceId[];
}

type Refuse = (id: string, error: ZodError) => void;

function skillCandidate(place: InspectedPlace, path: string, name: string): Candidate {
  const location = { ...place.location, path };
  return {
    kind: 'skill',
    id: locationId(location),
    name: itemName.parse(name),
    links: { source: locationLink(location) },
    location,
    ...(place.container === undefined ? {} : { container: place.container }),
    listedIn: [],
    provenance: place.provenance,
  };
}

// Folders where the skills CLI also looks for skills; skills.sh.json can name more.
const skillFolders: readonly DirectoryKey[] = [
  'skills',
  'curatedSkills',
  'experimentalSkills',
  'systemSkills',
  'claudeSkills',
  'agentsSkills',
];

interface SkillPath {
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

/** The skill folders at a plugin's component locations, named by their folder. */
function componentSkillPaths(place: InspectedPlace, { skills }: ComponentItems): SkillPath[] {
  // A skill at the plugin folder would take the plugin's id.
  return skills
    .filter((path) => path !== '')
    .map((relative) => {
      const path = joinPath(place.location.path, relative);
      return { path, name: path.split('/').at(-1) || place.location.repo };
    });
}

/**
 * Each skill folder the place holds, as paths and names; SKILL.md is read later. A plugin whose component locations
 * were read holds them there, in place of the default skills/ folder.
 */
function skillPaths(
  place: InspectedPlace,
  inspection: Inspection,
  components: ComponentItems | undefined,
): SkillPath[] {
  const keys = components === undefined ? skillFolders : skillFolders.filter((key) => key !== 'skills');
  const skills = skillFolderEntries(place, inspection, keys).map(({ path, name }) => ({ path, name }));
  // A repository that is one skill holds SKILL.md at its root; a marketplace repository keeps its id for the marketplace.
  const rootSkill =
    place.container === undefined &&
    inspection.files.marketplace === undefined &&
    inspection.marketplaceTooLarge !== true &&
    inspection.directories.root?.some((entry) => entry.name === 'SKILL.md' && entry.type === 'blob') === true;
  return [
    ...skills,
    ...(components === undefined ? [] : componentSkillPaths(place, components)),
    ...(rootSkill ? [{ path: place.location.path, name: place.location.repo }] : []),
  ];
}

/**
 * The marketplace (used internally to detect one-plugin marketplaces) and, when it lists one plugin, that entry's
 * plugin and the skills it lists.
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
    pluginCount: file.plugins.length,
  };
  const [entry, ...others] = file.plugins;
  if (entry === undefined || others.length > 0) return [marketplace];
  const listing = {
    source: 'github' as const,
    marketplace: place.location,
    marketplaceId: id,
    name: file.name,
    format: claudeCodeFormat,
  };
  // An entry the contracts refuse refuses only its plugin; the marketplace stays a candidate.
  return [marketplace, ...attempt(`${id} plugins[0]`, refuse, () => entryCandidates(entry, listing)).flat()];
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

/** The skills an inspection found in a place, with the skills at the plugin's component locations when they were read. */
export function skillCandidates(
  place: InspectedPlace,
  inspection: Inspection,
  refuse: Refuse,
  components?: ComponentItems,
): Candidate[] {
  return skillPaths(place, inspection, components).flatMap(({ path, name }) =>
    attempt(`${repositoryId(place.location)} skill`, refuse, () => skillCandidate(place, path, name)),
  );
}

/**
 * The skills and, at a topic repository's root, the marketplace an inspection found, with the skills at the plugin's
 * component locations when they were read.
 */
export function inspectionCandidates(
  place: InspectedPlace,
  inspection: Inspection,
  refuse: Refuse,
  components?: ComponentItems,
): Candidate[] {
  const { marketplace } = inspection.files;
  const items = skillCandidates(place, inspection, refuse, components);
  if (marketplace === undefined || place.container !== undefined) return items;
  return [
    ...attempt(repositoryId(place.location), refuse, () => marketplaceCandidates(place, marketplace, refuse)).flat(),
    ...items,
  ];
}
