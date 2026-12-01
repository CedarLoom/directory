import type { Candidate } from './candidate.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, repositoryId } from './github-location.ts';
import { marketplaceAdapter } from './marketplace-adapter.ts';
import type { SourceAdapter } from './source-adapter.ts';

/** The repositories of the makers of this Directory, whose items are listed whatever their rank. */
export const makersRepositories: readonly Repository[] = [{ owner: 'CedarLoom', repo: 'cedarloom' }];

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

// The makers' marketplace is read from GitHub like a topic repository, so it names no source of its own.
const makersMarketplace = marketplaceAdapter('github', makersRepositories);

/** The makers' marketplace with only the entries in the makers' repositories, so it adds no item that takes a place. */
export const makersAdapter: SourceAdapter = {
  id: makersMarketplace.id,
  async collect(client, log) {
    const result = await makersMarketplace.collect(client, log);
    const candidates = result.candidates.filter(({ location }) => location !== undefined && isFromMakers(location));
    return { ...result, candidates };
  },
};
