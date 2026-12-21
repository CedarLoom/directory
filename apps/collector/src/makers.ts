import type { Candidate } from './candidate.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, locationLink, repositoryId } from './github-location.ts';
import { type MarketplaceRepository, marketplaceAdapter } from './marketplace-adapter.ts';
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
];

/** The makers' Orca plugins, each at its repository's root; Orca reads no marketplace file, so this list names them. */
const orcaPluginRepositories: readonly Repository[] = [
  { owner: 'CedarLoom', repo: 'orca-cedarloom' },
  { owner: 'CedarLoom', repo: 'orca-cswap' },
  { owner: 'CedarLoom', repo: 'orca-ponytail' },
];

/** The makers' CedarLoom extensions, each with its `cedarloom-extension.json` at its repository's root. */
const extensionRepositories: readonly Repository[] = [
  { owner: 'CedarLoom', repo: 'cedarloom-cswap' },
  { owner: 'CedarLoom', repo: 'cedarloom-ponytail' },
];

/**
 * The repositories of the makers of this Directory that hold skills and plugins, which the run inspects and whose items
 * are listed whatever their rank.
 */
export const makersRepositories: readonly Repository[] = [...marketplaceRepositories, ...orcaPluginRepositories];

// An extension repository is the makers' too, though the run reads only its manifest.
const makersIds: ReadonlySet<string> = new Set(
  [...makersRepositories, ...extensionRepositories].map((repository) => repositoryId(repository)),
);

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

/** The item of the given kind a repository is at its root, at its default branch head. */
function rootItem(kind: 'plugin' | 'extension', repository: Repository): Candidate {
  const location = { ...repository, path: '', ref: 'HEAD' };
  return {
    kind,
    id: repositoryId(repository),
    name: repository.repo,
    links: { source: locationLink(location) },
    location,
    listedIn: [],
    provenance: ['github'],
  };
}

/** The plugin an Orca plugin repository is. */
function orcaPlugin(repository: Repository): Candidate {
  // `orca plugin install` reads the repository at its default branch, as an unpinned GitHub source of a marketplace.
  return { ...rootItem('plugin', repository), source: { kind: 'github', pin: 'none' } };
}

// The makers' marketplaces are read from GitHub like a topic repository, so they name no source of their own.
const makersMarketplaces = marketplaceAdapter('github', marketplaceRepositories);

/**
 * The makers' marketplaces with only the entries in the makers' repositories, so they add no item that takes a place,
 * the makers' Orca plugins and the makers' CedarLoom extensions, the only extensions listed.
 */
export const makersAdapter: SourceAdapter = {
  id: makersMarketplaces.id,
  async collect(client, log) {
    const result = await makersMarketplaces.collect(client, log);
    const candidates = result.candidates.filter(({ location }) => location !== undefined && isFromMakers(location));
    const extensions = extensionRepositories.map((repository) => rootItem('extension', repository));
    return { ...result, candidates: [...candidates, ...orcaPluginRepositories.map(orcaPlugin), ...extensions] };
  },
};
