// The commit a gate compares the branch with.

/**
 * Where HEAD left origin/main; on main itself, HEAD while tracked files hold uncommitted changes, else its first parent,
 * as without origin/main, in a CI checkout of a pull request's merge commit.
 * That compares one commit: the pull request run covers the whole range, a push or merge queue run only its last commit.
 */
export async function baseCommit(readGit: (...args: string[]) => Promise<string>): Promise<string> {
  // `rev-list` prints no signature line under `log.showSignature`, unlike `log`.
  const [head = '', firstParent = ''] = (await readGit('rev-list', '--parents', '-1', 'HEAD')).split(' ');
  const main = await readGit('for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/main');
  if (main !== '') {
    const forkPoint = await readGit('merge-base', 'HEAD', main);
    if (forkPoint !== head) return forkPoint;
    // HEAD is on main and passed the gates there, so only uncommitted changes are new.
    if ((await readGit('status', '--porcelain', '--untracked-files=no')) !== '') return head;
  }
  if (firstParent === '') throw new Error('HEAD has no parent in this clone; fetch at least two commits');
  return firstParent;
}
