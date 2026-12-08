// The commit a gate compares the branch with.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const git = async (...args: string[]) => (await run('git', args, { maxBuffer: 64 * 1024 * 1024 })).stdout.trim();

/**
 * Where HEAD left origin/main; on main itself, and in a CI checkout of a pull request's merge commit, its first parent.
 * That compares one commit: the pull request run covers the whole range, a push or merge queue run only its last commit.
 */
export async function baseCommit(readGit: (...args: string[]) => Promise<string>): Promise<string> {
  // `rev-list` prints no signature line under `log.showSignature`, unlike `log`.
  const [head = '', firstParent = ''] = (await readGit('rev-list', '--parents', '-1', 'HEAD')).split(' ');
  const main = await readGit('for-each-ref', '--format=%(objectname)', 'refs/remotes/origin/main');
  const forkPoint = main === '' ? head : await readGit('merge-base', 'HEAD', main);
  if (forkPoint !== head) return forkPoint;
  if (firstParent === '') throw new Error('HEAD has no parent in this clone; fetch at least two commits');
  return firstParent;
}
