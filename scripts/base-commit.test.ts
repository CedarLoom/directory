import { expect, it } from 'vitest';
import { baseCommit } from './base-commit.ts';

/** A git that answers the three questions of `baseCommit` from a fixed history. */
const history =
  ({ parents, main, mergeBase }: { parents: string; main: string; mergeBase?: string }) =>
  async (command: string) =>
    ({ 'rev-list': parents, 'for-each-ref': main, 'merge-base': mergeBase ?? '' })[command] ?? '';

it('takes where the branch left origin/main', async () =>
  expect(await baseCommit(history({ parents: 'head parent', main: 'main', mergeBase: 'fork' }))).toBe('fork'));

it('takes the first parent on main and without origin/main', async () => {
  expect(await baseCommit(history({ parents: 'head first second', main: 'main', mergeBase: 'head' }))).toBe('first');
  expect(await baseCommit(history({ parents: 'head first', main: '' }))).toBe('first');
});

it('refuses a commit without a parent', () =>
  expect(baseCommit(history({ parents: 'head', main: '' }))).rejects.toThrow('HEAD has no parent'));
