import { expect, test } from 'vitest';
import type { Rubric } from './data-types.ts';
import { flagSeverity, topSeverity } from './flag-severity.ts';

const rubric: Pick<Rubric, 'flagPenalties'> = {
  flagPenalties: [
    { flag: 'mcp-stdio-unpinned-package', points: 20 },
    { flag: 'unpinned-source', points: 10 },
    { flag: 'hook-http', points: 9.5 },
    { flag: 'scripts-present', points: 5 },
    { flag: 'mcp-remote', points: 0 },
    { flag: 'listed-official-marketplace', points: -10 },
  ],
};

test('a flag is as serious as the penalty of the rubric that scored the item', () => {
  expect(
    (
      [
        'mcp-stdio-unpinned-package',
        'unpinned-source',
        'hook-http',
        'scripts-present',
        'mcp-remote',
        'listed-official-marketplace',
        'bin-executables',
      ] as const
    ).map((flag) => flagSeverity(flag, rubric)),
  ).toEqual(['high', 'high', 'medium', 'medium', 'info', 'positive', 'info']);
});

test('without a scoring rubric every flag is info', () => {
  expect(flagSeverity('unpinned-source', undefined)).toBe('info');
});

test('the top severity counts the flags that have it, and a good sign ranks below info', () => {
  expect([
    topSeverity(['scripts-present', 'unpinned-source', 'hook-http', 'mcp-stdio-unpinned-package'], rubric),
    topSeverity(['listed-official-marketplace', 'bin-executables'], rubric),
    topSeverity(['listed-official-marketplace'], rubric),
    topSeverity([], rubric),
  ]).toEqual([
    { severity: 'high', count: 2 },
    { severity: 'info', count: 1 },
    { severity: 'positive', count: 1 },
    undefined,
  ]);
});
