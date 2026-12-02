import type { Candidate } from './candidate.ts';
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
function currentId(id: string, renames: Renames): string {
  const [gh, owner, repo, ...path] = id.split('.');
  const current = renames.get(`${gh}.${owner}.${repo}`);
  return current === undefined ? id : [repositoryId(current), ...path].join('.');
}

const repositoryLink = ({ owner, repo }: Repository) => `https://github.com/${owner}/${repo}`;

/** The location under its current name and the source link, which points into it, with it. */
function currentPlace(location: GitHubLocation, links: Candidate['links'], renames: Renames) {
  const current = currentRepository(location, renames);
  const [from, to] = [repositoryLink(location), repositoryLink(current)];
  const { source } = links;
  return {
    location: current,
    links: source?.startsWith(from) === true ? { ...links, source: `${to}${source.slice(from.length)}` } : links,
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
    const { kind, id, container, listedIn, installs, location, links } = candidate;
    return {
      ...candidate,
      // An MCP server's id is its registry name, not its repository.
      id: kind === 'mcp-server' ? id : currentId(id, renames),
      ...(container === undefined ? {} : { container: currentId(container, renames) }),
      listedIn: listedIn.map((marketplace) => currentId(marketplace, renames)),
      ...(installs === undefined ? {} : { installs: installs.map((install) => currentInstall(install, renames)) }),
      ...(location === undefined ? {} : currentPlace(location, links, renames)),
    };
  });
}
