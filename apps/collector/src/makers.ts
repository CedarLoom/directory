import type { Candidate, Located } from './candidate.ts';
import { readRepositoryFile, type Repository } from './github-contents.ts';
import { type GitHubLocation, locationId, locationLink, repositoryId } from './github-location.ts';
import type { HttpClient } from './http-client.ts';
import { claudeCodeFormat, type MarketplaceRepository, marketplaceAdapter, notFound } from './marketplace-adapter.ts';
import { currentId, type Renames } from './repository-renames.ts';
import type { SourceAdapter } from './source-adapter.ts';

/**
 * The makers' repositories with a Claude Code marketplace file, which lists their plugins. The cedarloom repository's
 * main holds no marketplace file: the release writes it to `stable`, beside the bundled plugin, and the plugin's source
 * is on main as well.
 */
const marketplaceRepositories: readonly MarketplaceRepository[] = [
  { owner: 'CedarLoom', repo: 'cedarloom', marketplaceRef: 'stable' },
  { owner: 'CedarLoom', repo: 'vault' },
  { owner: 'CedarLoom', repo: 'career' },
];

/** The folder on main of each plugin the marketplace file on `stable` names by the folder the release builds it into. */
const sourceFolders: ReadonlyMap<unknown, string> = new Map([['./plugins/claude-code', './plugins/cedarloom']]);

/** The makers' Orca plugins, each at its repository's root; Orca reads no marketplace file, so this list names them. */
const orcaPluginRepositories: readonly Repository[] = [
  { owner: 'CedarLoom', repo: 'orca-cedarloom' },
  { owner: 'CedarLoom', repo: 'orca-cswap' },
  { owner: 'CedarLoom', repo: 'orca-ponytail' },
];

/** The makers' CedarLoom extensions, each a folder with its `cedarloom-extension.json`. */
const extensionFolders: readonly (Repository & { path: string })[] = [
  { owner: 'CedarLoom', repo: 'cedarloom', path: 'extensions/cswap' },
  { owner: 'CedarLoom', repo: 'cedarloom', path: 'extensions/ponytail' },
];

/**
 * The repositories of the makers of this Directory that hold skills and plugins, which the run inspects and whose items
 * are listed whatever their rank.
 */
export const makersRepositories: readonly Repository[] = [...marketplaceRepositories, ...orcaPluginRepositories];

const makersIds: ReadonlySet<string> = new Set(makersRepositories.map((repository) => repositoryId(repository)));

/** The ids of the makers' repositories under their current names after the renames GitHub answered with. */
export function currentMakersIds(renames: Renames): ReadonlySet<string> {
  return new Set([...makersIds].map((id) => currentId(id, renames)));
}

function isMakersRepository(repository: Repository, makers: ReadonlySet<string> = makersIds): boolean {
  return makers.has(repositoryId(repository));
}

/** Whether a location is in a makers' repository at its default branch head, the only content the makers publish. */
export function isFromMakers(location: GitHubLocation, makers: ReadonlySet<string> = makersIds): boolean {
  return isMakersRepository(location, makers) && location.ref === 'HEAD';
}

/**
 * Whether a candidate points into a makers' repository at another commit or ref; GitHub serves a fork's commit through
 * its parent repository, so such a candidate may hold what the makers never published.
 */
export function pinsMakersRepository({ location }: Candidate): boolean {
  return location !== undefined && isMakersRepository(location) && !isFromMakers(location);
}

/** The item of the given kind and name at a folder of a makers' repository, at its default branch head. */
function makersItem(kind: 'plugin' | 'extension', name: string, folder: Repository & { path: string }): Located {
  const location = { ...folder, ref: 'HEAD' };
  return {
    kind,
    id: locationId(location),
    name,
    links: { source: locationLink(location) },
    location,
    listedIn: [],
    provenance: ['github'],
  };
}

/** The plugin an Orca plugin repository is. */
function orcaPlugin(repository: Repository): Located {
  // `orca plugin install` reads the repository at its default branch, as an unpinned GitHub source of a marketplace.
  return {
    ...makersItem('plugin', repository.repo, { ...repository, path: '' }),
    source: { kind: 'github', pin: 'none' },
  };
}

// The makers' marketplaces are read from GitHub like a topic repository, so they name no source of their own.
const makersMarketplaces = marketplaceAdapter('github', marketplaceRepositories, {
  ...claudeCodeFormat,
  source: (value) => sourceFolders.get(value) ?? value,
});

/** Fails on an entry whose folder is not on the default branch, as the run would leave a moved item out unseen. */
async function requireFolder(client: HttpClient, { id, name, location }: Located): Promise<void> {
  if (location.path === '') return;
  try {
    // GitHub answers a folder's path with its listing.
    await readRepositoryFile(client, location, location.path, { maxBytes: 1024 * 1024, handled: notFound });
  } catch (error) {
    if (!notFound(error)) throw error;
    throw new Error(`${id}: the folder ${location.path} of the makers' entry ${name} is not on the default branch`, {
      cause: error,
    });
  }
}

/**
 * The makers' marketplaces with only the entries in the makers' repositories, so they add no item that takes a place,
 * the makers' Orca plugins and the makers' CedarLoom extensions, the only extensions listed.
 */
export const makersAdapter: SourceAdapter = {
  id: makersMarketplaces.id,
  async collect(client, log) {
    const result = await makersMarketplaces.collect(client, log);
    const listed = result.candidates.filter(
      (candidate): candidate is Located => candidate.location !== undefined && isFromMakers(candidate.location),
    );
    const extensions = extensionFolders.map((folder) =>
      makersItem('extension', folder.path.slice(folder.path.lastIndexOf('/') + 1), folder),
    );
    const candidates = [...listed, ...orcaPluginRepositories.map(orcaPlugin), ...extensions];
    await Promise.all(candidates.map((candidate) => requireFolder(client, candidate)));
    return { ...result, candidates };
  },
};
