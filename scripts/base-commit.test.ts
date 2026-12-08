import { expect, it } from 'vitest';
import { baseCommit } from './base-commit.ts';

/** A git that answers the questions of `baseCommit` from a fixed history and working tree. */
const history =
  ({ parents, main, mergeBase, status }: { parents: string; main: string; mergeBase?: string; status?: string }) =>
  async (command: string) =>
    ({ 'rev-list': parents, 'for-each-ref': main, 'merge-base': mergeBase ?? '', status: status ?? '' })[command] ?? '';

it('takes where the branch left origin/main', async () =>
  expect(await baseCommit(history({ parents: 'head parent', main: 'main', mergeBase: 'fork' }))).toBe('fork'));

it('takes the first parent on main and without origin/main', async () => {
  expect(await baseCommit(history({ parents: 'head first second', main: 'main', mergeBase: 'head' }))).toBe('first');
  expect(await baseCommit(history({ parents: 'head first', main: '' }))).toBe('first');
});

it('takes HEAD on origin/main while tracked files hold uncommitted changes, the first parent without origin/main', async () => {
  expect(await baseCommit(history({ parents: 'head first', main: 'main', mergeBase: 'head', status: ' M a.ts' }))).toBe(
    'head',
  );
  expect(await baseCommit(history({ parents: 'head first', main: '', status: ' M a.ts' }))).toBe('first');
});

it('refuses a commit without a parent', () =>
  expect(baseCommit(history({ parents: 'head', main: '' }))).rejects.toThrow('HEAD has no parent'));
