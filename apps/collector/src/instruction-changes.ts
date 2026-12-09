import { contentHash, type flag, relativePath } from '@directory/contracts';
import type { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import { textChecks } from './skill-analyzer.ts';
import { flaggedLines, type SkillFile } from './skill-safety.ts';

type Flag = z.infer<typeof flag>;

/** A changed instruction file: lines added and removed, and the added lines that raise a flag, by line number. */
export interface ChangedFile {
  path: string;
  added: number;
  removed: number;
  flagged: { line: number; flags: Flag[] }[];
}

/** A skill's instruction files: its SKILL.md, then its scripts. */
export function instructionFiles(skillMd: string, scripts: readonly SkillFile[]): SkillFile[] {
  return [{ path: 'SKILL.md', text: skillMd }, ...scripts];
}

/** The content hash of instruction files by path, so the order the scripts were read in does not change it. */
export function instructionHash(files: readonly SkillFile[]): string {
  return contentHash(Object.fromEntries(files.map(({ path, text }) => [path, text])));
}

const textFlags = [
  ['hidden-unicode', 'hiddenUnicode'],
  ['pipe-to-shell', 'pipeToShell'],
  ['permission-bypass', 'permissionBypass'],
] as const;

/** The flags of one SKILL.md line from the checks that read any part of its text. */
function lineTextFlags(text: string): Flag[] {
  const checks = textChecks(text);
  return textFlags.flatMap(([flag, key]) => (checks[key] ? [flag] : []));
}

/** The numbers of the lines of `after` that `before` does not hold, matched as a multiset so moved lines stay unchanged. */
function addedLines(before: readonly string[], after: readonly string[]): { added: number[]; removed: number } {
  const left = new Map<string, number>();
  for (const line of before) left.set(line, (left.get(line) ?? 0) + 1);
  const added: number[] = [];
  for (const [index, line] of after.entries()) {
    const count = left.get(line) ?? 0;
    if (count > 0) left.set(line, count - 1);
    else added.push(index + 1);
  }
  return { added, removed: [...left.values()].reduce((sum, count) => sum + count, 0) };
}

// shortcut: scripts whose names are no record path share the entry `scripts/`, so their line numbers mix; name them apart if such names show up.
const recordPath = (path: string) => (relativePath.safeParse(path).success ? path : 'scripts/');

/** Where the line checks flag each line of the files, as `<file>:<line>`. */
function lineFlagsOf(files: readonly SkillFile[]): Map<string, Set<Flag>> {
  const [skillMd, ...scripts] = files;
  const flagsAt = new Map<string, Set<Flag>>();
  for (const { file, line, flag } of flaggedLines(skillMd?.text ?? '', scripts))
    flagsAt.set(`${file}:${line}`, (flagsAt.get(`${file}:${line}`) ?? new Set()).add(flag));
  return flagsAt;
}

/** The change of one file, with the flags of its added lines; undefined for an unchanged file. */
function fileChange(path: string, before: string[], after: string[], flagsAt: ReadonlyMap<string, Set<Flag>>) {
  const { added, removed } = addedLines(before, after);
  if (added.length === 0 && removed === 0) return undefined;
  const flagged = added.flatMap((line) => {
    const flags = new Set(flagsAt.get(`${path}:${line}`));
    if (path === 'SKILL.md') for (const flag of lineTextFlags(after[line - 1] ?? '')) flags.add(flag);
    return flags.size === 0 ? [] : [{ line, flags: [...flags].toSorted(byCodeUnits) }];
  });
  return { added: added.length, removed, flagged };
}

const lines = (files: readonly SkillFile[], path: string) =>
  files.find((file) => file.path === path)?.text.split('\n') ?? [];

/**
 * The instruction files whose lines changed from `before` to `after`, in code unit order of their paths; an added line
 * carries the flags the line checks raise for it in `after`, and the text checks for a line of SKILL.md.
 */
export function instructionChanges(before: readonly SkillFile[], after: readonly SkillFile[]): ChangedFile[] {
  const flagsAt = lineFlagsOf(after);
  const changed = new Map<string, ChangedFile>();
  for (const path of new Set([...before, ...after].map((file) => file.path))) {
    const change = fileChange(path, lines(before, path), lines(after, path), flagsAt);
    if (change === undefined) continue;
    const key = recordPath(path);
    const earlier = changed.get(key) ?? { path: key, added: 0, removed: 0, flagged: [] };
    changed.set(key, {
      path: key,
      added: earlier.added + change.added,
      removed: earlier.removed + change.removed,
      flagged: [...earlier.flagged, ...change.flagged],
    });
  }
  return [...changed.values()].toSorted((first, second) => byCodeUnits(first.path, second.path));
}
