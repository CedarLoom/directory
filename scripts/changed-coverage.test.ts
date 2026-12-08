import { expect, it } from 'vitest';
import { changedLineCoverage, changedLines, changedLineVerdict } from './changed-coverage.ts';

const diff = `diff --git a/scripts/a.ts b/scripts/a.ts
--- a/scripts/a.ts
+++ b/scripts/a.ts
@@ -1,0 +2,3 @@
+const a = 1;
+++ counter;
@@ -9 +12 @@
--- old
+++ new
diff --git a/scripts/gone.ts b/scripts/gone.ts
--- a/scripts/gone.ts
+++ /dev/null
@@ -1,2 +0,0 @@
-const gone = 1;`;

it('reads the added and changed lines of each file and skips removed files', () =>
  expect(changedLines(diff)).toEqual(new Map([['scripts/a.ts', new Set([2, 3, 4, 12])]])));

it('reads a name with a space without its trailing tab and refuses a quoted name', () => {
  expect(changedLines('diff --git a/a b.ts b/a b.ts\n--- a/a b.ts\t\n+++ b/a b.ts\t\n@@ -1 +1 @@')).toEqual(
    new Map([['a b.ts', new Set([1])]]),
  );
  expect(() => changedLines('diff --git "a/a\\"b.ts" "b/a\\"b.ts"\n+++ "b/a\\"b.ts"')).toThrow('Rename');
});

it('counts each changed line that starts a statement once, as run when any of its statements ran', () =>
  expect(
    changedLineCoverage(
      {
        '/repo/scripts/a.ts': {
          statementMap: {
            0: { start: { line: 2 } },
            1: { start: { line: 2 } },
            2: { start: { line: 4 } },
            3: { start: { line: 12 } },
            4: { start: { line: 20 } },
          },
          s: { 0: 0, 1: 3, 2: 0, 3: 1, 4: 0 },
        },
        '/repo/scripts/unchanged.ts': { statementMap: { 0: { start: { line: 2 } } }, s: { 0: 0 } },
      },
      changedLines(diff),
      '/repo',
    ),
  ).toEqual({ covered: 2, total: 3 }));

it('fails below 80 percent of the changed coverable lines and passes from 80 percent or without such lines', () =>
  expect(
    [
      { covered: 1999, total: 2500 },
      { covered: 4, total: 5 },
      { covered: 0, total: 0 },
    ].map((lines) => changedLineVerdict(lines, 'abc').passed),
  ).toEqual([false, true, true]));
