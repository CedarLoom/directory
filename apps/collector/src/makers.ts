import type { Candidate } from './candidate.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, locationLink, repositoryId } from './github-location.ts';
import { marketplaceAdapter } from './marketplace-adapter.ts';
import type { SourceAdapter } from './source-adapter.ts';

/** The makers' repositories with a Claude Code marketplace file, which lists their plugins. */
const marketplaceRepositories: readonly Repository[] = [
  { owner: 'CedarLoom', repo: 'cedarloom' },
  { owner: 'CedarLoom', repo: 'second-brain' },
];

/** The makers' Orca plugins, each at its repository's root; Orca reads no marketplace file, so this list names them. */
const orcaPluginRepositories: readonly Repository[] = [
  { owner: 'CedarLoom', repo: 'orca-cedarloom' },
  { owner: 'CedarLoom', repo: 'orca-cswap' },
  { owner: 'CedarLoom', repo: 'orca-ponytail' },
];

/** The repositories of the makers of this Directory, whose items are listed whatever their rank. */
export const makersRepositories: readonly Repository[] = [...marketplaceRepositories, ...orcaPluginRepositories];

const makersIds: ReadonlySet<string> = new Set(makersRepositories.map((repository) => repositoryId(repository)));

function isMakersRepository(repository: Repository): boolean {
  return makersIds.has(repositoryId(repository));
}

/** Whether a location is in a makers' repository at its default branch head, the only content the makers publish. */
export function isFromMakers(location: GitHubLocation): boolean {
  return isMakersRepository(location) && location.ref === 'HEAD';
}

/**
 * Whether a candidate points into a makers' repository at another commit or ref; GitHub serves a fork's commit through
 * its parent repository, so such a candidate may hold what the makers never published.
 */
export function pinsMakersRepository({ location }: Candidate): boolean {
  return location !== undefined && isMakersRepository(location) && !isFromMakers(location);
}

/** The plugin an Orca plugin repository is, at its default branch head. */
function orcaPlugin(repository: Repository): Candidate {
  const location = { ...repository, path: '', ref: 'HEAD' };
  return {
    kind: 'plugin',
    id: repositoryId(repository),
    name: repository.repo,
    links: { source: locationLink(location) },
    location,
    listedIn: [],
    provenance: ['github'],
    // `orca plugin install` reads the repository itself, as Claude Code reads a plugin at a path of its own marketplace.
    source: { kind: 'path', pin: 'marketplace-commit' },
  };
}

// The makers' marketplaces are read from GitHub like a topic repository, so they name no source of their own.
const makersMarketplaces = marketplaceAdapter('github', marketplaceRepositories);

/**
 * The makers' marketplaces with only the entries in the makers' repositories, so they add no item that takes a place,
 * and the makers' Orca plugins.
 */
export const makersAdapter: SourceAdapter = {
  id: makersMarketplaces.id,
  async collect(client, log) {
    const result = await makersMarketplaces.collect(client, log);
    const candidates = result.candidates.filter(({ location }) => location !== undefined && isFromMakers(location));
    return { ...result, candidates: [...candidates, ...orcaPluginRepositories.map(orcaPlugin)] };
  },
};
