import type { Candidate } from './candidate.ts';
import type { Exclusions } from './exclusions.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, parseRepository, repositoryId } from './github-location.ts';

/** The current name of each repository GitHub answered for under another name, by the id of that other name. */
export type Renames = Map<string, Repository>;

/** The repository under its current name. */
export function currentRepository<T extends Repository>(repository: T, renames: Renames): T {
  const current = renames.get(repositoryId(repository));
  return current === undefined ? repository : { ...repository, owner: current.owner, repo: current.repo };
}

/** The id with its repository segments `gh.<owner>.<repo>` under the repository's current name. */
export function currentId(id: string, renames: Renames): string {
  const [gh, owner, repo, ...path] = id.split('.');
  const current = renames.get(`${gh}.${owner}.${repo}`);
  return current === undefined ? id : [repositoryId(current), ...path].join('.');
}

/** The ids of the earlier names of each renamed repository the run saw, by the id of its current name. */
export function earlierNames(renames: Renames): Map<string, string[]> {
  const earlier = new Map<string, string[]>();
  for (const [old, current] of renames) {
    const id = repositoryId(current);
    earlier.set(id, [...(earlier.get(id) ?? []), old]);
  }
  return earlier;
}

/** The item's id, then its id under each earlier name of its repository the run saw, as published data may name it. */
export function idsUnderEveryName(
  id: string,
  repository: string,
  earlier: ReadonlyMap<string, readonly string[]>,
): string[] {
  // An id starts with its repository's, so an earlier name of the repository gives the earlier id.
  return [id, ...(earlier.get(repository) ?? []).map((name) => `${name}${id.slice(repository.length)}`)];
}

/** The exclusions matched under an id's current name and each earlier name of its repository the run saw. */
export function withEarlierNames(excluded: Exclusions, renames: Renames): Exclusions {
  const earlier = earlierNames(renames);
  return {
    has: (id) => {
      const [gh, owner, repo, ...path] = id.split('.');
      const names = earlier.get(`${gh}.${owner}.${repo}`) ?? [];
      return excluded.has(id) || names.some((old) => excluded.has([old, ...path].join('.')));
    },
  };
}

const repositoryLink = ({ owner, repo }: Repository) => `https://github.com/${owner}/${repo}`;

/** The location under its current name and the source link, which points into it, with it. */
function currentPlace(location: GitHubLocation, links: Candidate['links'], renames: Renames) {
  const current = currentRepository(location, renames);
  const [from, to] = [repositoryLink(location), repositoryLink(current)];
  const { source } = links;
  // GitHub matches names in any case; the boundary keeps a link into `<repo>-other` as it is.
  const rest = source?.toLowerCase().startsWith(from.toLowerCase()) === true ? source.slice(from.length) : undefined;
  return {
    location: current,
    links: rest !== undefined && /^(?:[/?#]|$)/.test(rest) ? { ...links, source: `${to}${rest}` } : links,
  };
}

function currentInstall(install: NonNullable<Candidate['installs']>[number], renames: Renames) {
  const repository = parseRepository(install.repository);
  const current = repository && currentRepository(repository, renames);
  return {
    ...install,
    marketplace: currentId(install.marketplace, renames),
    ...(current && { repository: `${current.owner}/${current.repo}` }),
  };
}

/** The candidates with each repository under its current name: in their location, source link, ids and installs. */
export function currentNames(candidates: readonly Candidate[], renames: Renames): Candidate[] {
  return candidates.map((candidate) => {
    const { id, container, listedIn, installs, location, links } = candidate;
    return {
      ...candidate,
      id: currentId(id, renames),
      ...(container === undefined ? {} : { container: currentId(container, renames) }),
      listedIn: listedIn.map((marketplace) => currentId(marketplace, renames)),
      ...(installs === undefined ? {} : { installs: installs.map((install) => currentInstall(install, renames)) }),
      ...(location === undefined ? {} : currentPlace(location, links, renames)),
    };
  });
}
