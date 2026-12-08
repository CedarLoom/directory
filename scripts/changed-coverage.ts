// The lines a branch changes keep the changed-line floor: reads the coverage of `pnpm run test` and the diff to the base commit.
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { z } from 'zod';
import { baseCommit } from './base-commit.ts';
import { git } from './git.ts';

/** Percent of the changed coverable lines that the tests run. */
const changedLineFloor = 80;

const coverageMap = z.record(
  z.string(),
  z.object({
    statementMap: z.record(z.string(), z.object({ start: z.object({ line: z.number() }) })),
    s: z.record(z.string(), z.number()),
  }),
);

/** The path in a `+++ ` header line, none for a removed file. */
function newPath(line: string): string | undefined {
  // Git ends a name that holds a space with a tab, and quotes one that holds a quote, backslash or control character.
  const path = line.slice(4).replace(/\t$/, '');
  if (path.startsWith('"')) throw new Error(`Rename ${path}: the changed-line floor reads no quoted file name.`);
  return path.startsWith('b/') ? path.slice(2) : undefined;
}

/** The added and changed lines of each file in the output of `git diff --unified=0`. */
export function changedLines(diff: string): Map<string, Set<number>> {
  const files = new Map<string, Set<number>>();
  let lines: Set<number> | undefined;
  // A removed line can start with `--- ` and an added one with `+++ `: file headers come only between `diff --git` and the first hunk.
  let inHeader = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      inHeader = true;
      lines = undefined;
    } else if (inHeader && line.startsWith('+++ ')) {
      const path = newPath(line);
      if (path !== undefined) files.set(path, (lines = new Set()));
    }
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk) continue;
    inHeader = false;
    if (!lines) continue;
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    for (let n = start; n < start + count; n++) lines.add(n);
  }
  return files;
}

/**
 * The changed lines that start a statement, and those of them that ran; a line counts as run when any statement starting on it ran,
 * as istanbul counts lines. Coverage keys are absolute paths, the diff's are relative to `root`.
 */
export function changedLineCoverage(coverage: unknown, changed: Map<string, Set<number>>, root: string) {
  let covered = 0;
  let total = 0;
  for (const [file, { statementMap, s }] of Object.entries(coverageMap.parse(coverage))) {
    const lines = changed.get(relative(root, file));
    if (!lines) continue;
    const runs = new Map<number, number>();
    for (const [id, { start }] of Object.entries(statementMap)) {
      if (lines.has(start.line)) runs.set(start.line, Math.max(runs.get(start.line) ?? 0, s[id] ?? 0));
    }
    total += runs.size;
    covered += [...runs.values()].filter((count) => count > 0).length;
  }
  return { covered, total };
}

/** Whether the run share of the changed coverable lines reaches the floor, and the line that says so; no such line passes. */
export function changedLineVerdict({ covered, total }: { covered: number; total: number }, base: string) {
  const percent = total === 0 ? 100 : (100 * covered) / total;
  const summary = `${covered} of ${total} changed coverable lines since ${base} run in the tests (${Math.floor(percent * 10) / 10}%)`;
  return percent < changedLineFloor
    ? { passed: false, message: `${summary}, below the changed-line floor of ${changedLineFloor}%.` }
    : { passed: true, message: `${summary}.` };
}

if (import.meta.main) {
  const base = await baseCommit(git);
  const diff = await git(
    '-c',
    'core.quotePath=false',
    'diff',
    '--unified=0',
    '--no-color',
    '--no-ext-diff',
    '--src-prefix=a/',
    '--dst-prefix=b/',
    base,
  );
  const coverage = JSON.parse(await readFile('coverage/coverage-final.json', 'utf8'));
  const { passed, message } = changedLineVerdict(
    changedLineCoverage(coverage, changedLines(diff), process.cwd()),
    base,
  );
  if (!passed) {
    console.error(message);
    process.exit(1);
  }
  console.log(message);
}
