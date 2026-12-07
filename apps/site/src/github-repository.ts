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
