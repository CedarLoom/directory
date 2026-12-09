import { expect, it } from 'vitest';
import { ownedSteps } from './fit-signals.ts';

it('reads a step only from a whole word of a name', () => {
  expect(ownedSteps(['code-review', 'git_worktrees', 'Plan', 'preview', 'planet', 'emerge'])).toEqual([
    'planning',
    'review',
    'worktrees',
  ]);
});
