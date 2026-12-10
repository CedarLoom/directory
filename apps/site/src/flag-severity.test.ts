import { expect, test } from 'vitest';
import type { Rubric } from './data-types.ts';
import { flagSeverity, topSeverity } from './flag-severity.ts';

const rubric: Pick<Rubric, 'flagPenalties'> = {
  flagPenalties: [
    { flag: 'mcp-stdio-unpinned-package', points: 20 },
    { flag: 'unpinned-source', points: 10 },
    { flag: 'hook-http', points: 9.5 },
    { flag: 'scripts-present', points: 5 },
  ],
};

test('a safety flag is as serious as the penalty of the rubric that scored the item', () => {
  expect(
    (['mcp-stdio-unpinned-package', 'unpinned-source', 'hook-http', 'scripts-present'] as const).map((flag) =>
      flagSeverity(flag, rubric),
    ),
  ).toEqual(['high', 'high', 'medium', 'medium']);
});

test('the top severity counts the safety flags that have it and leaves out the information labels', () => {
  expect([
    topSeverity(['scripts-present', 'unpinned-source', 'hook-http', 'mcp-stdio-unpinned-package'], rubric),
    topSeverity(['scripts-present', 'bin-executables'], rubric),
    topSeverity(['bin-executables'], rubric),
    topSeverity(['unpinned-source'], undefined),
  ]).toEqual([{ severity: 'high', count: 2 }, { severity: 'medium', count: 1 }, undefined, undefined]);
});
