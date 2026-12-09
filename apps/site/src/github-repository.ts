// The owner and repository name rules of the record contract, so a name pasted into a command holds no shell character.
const owner = /^[A-Za-z0-9-]{1,39}$/;
const repository = /^[A-Za-z0-9._-]{1,100}$/;

/** The owner and name of the GitHub repository the source link points into. */
export function githubRepository(source: string | undefined): { owner: string; repo: string } | undefined {
  if (source === undefined) return undefined;
  const url = new URL(source);
  const [, name, repo] = url.pathname.split('/');
  return url.hostname === 'github.com' &&
    name !== undefined &&
    repo !== undefined &&
    owner.test(name) &&
    repository.test(repo)
    ? { owner: name, repo }
    : undefined;
}

/** The owner and name of the repository a `gh.<owner>.<repo>` id names, undoing the id's `_xx` escapes; undefined for another id. */
export function repositoryOfId(id: string): { owner: string; repo: string } | undefined {
  const [host, name, repo, ...rest] = id
    .split('.')
    .map((segment) =>
      segment.replaceAll(/_([0-9a-f]{2})/g, (_, code: string) => String.fromCharCode(Number.parseInt(code, 16))),
    );
  return host === 'gh' &&
    name !== undefined &&
    repo !== undefined &&
    rest.length === 0 &&
    owner.test(name) &&
    repository.test(repo)
    ? { owner: name, repo }
    : undefined;
}
