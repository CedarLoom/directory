import { contentHash, type flag, maxChangeEntries, relativePath } from '@directory/contracts';
import { currentRubric, safetyFlags } from '@directory/scoring';
import type { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import { textChecks } from './skill-analyzer.ts';
import { flaggedLines, lineFlags, type SkillFile } from './skill-safety.ts';

type Flag = z.infer<typeof flag>;

/** A changed instruction file: lines added and removed, and the added lines that raise a safety flag, by line number. */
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

/**
 * The flags of each SKILL.md line from the checks that read any part of the text, each read once with the lines a
 * backslash at a line end joins to it, as a shell reads them; a space before a chain after the first line keeps a byte
 * order mark there from passing as the file's start.
 */
function textFlagsByLine(lines: readonly string[]): Flag[][] {
  const byLine: Flag[][] = [];
  let start = 0;
  for (const [index, line] of lines.entries()) {
    if (/\\\r?$/.test(line) && index < lines.length - 1) continue;
    const text = lines.slice(start, index + 1).join('\n');
    const checks = textChecks(start === 0 ? text : ` ${text}`);
    const flags = textFlags.flatMap(([flag, key]) => (checks[key] ? [flag] : []));
    for (let chained = start; chained <= index; chained += 1) byLine.push(flags);
    start = index + 1;
  }
  return byLine;
}

/**
 * The numbers of the lines of `after` that `before` does not hold, matched as a multiset so moved lines stay unchanged;
 * of equal lines the flagged ones count as added first, so a flagged copy of a line quoted elsewhere is not hidden.
 */
function addedLines(before: readonly string[], after: readonly string[], flagged: (line: number) => boolean) {
  const counts = Map.groupBy(before, (line) => line);
  const occurrences = Map.groupBy(
    after.map((text, index) => ({ text, line: index + 1 })),
    ({ text }) => text,
  );
  const removed = [...counts].reduce(
    (sum, [text, copies]) => sum + Math.max(copies.length - (occurrences.get(text)?.length ?? 0), 0),
    0,
  );
  const added = [...occurrences].flatMap(([text, copies]) =>
    copies
      .map(({ line }) => line)
      .toSorted((a, b) => Number(flagged(b)) - Number(flagged(a)))
      .slice(0, Math.max(copies.length - (counts.get(text)?.length ?? 0), 0)),
  );
  return { added: added.toSorted((a, b) => a - b), removed };
}

// shortcut: scripts whose names are no record path share the entry `scripts/`, so their line numbers mix; name them apart if such names show up.
const recordPath = (path: string) => (relativePath.safeParse(path).success ? path : 'scripts/');

/**
 * Where the line checks raise a safety flag on each line of the files, as `<file>:<line>`; information labels stay out,
 * so their lines never push a safety flag past the cap.
 */
function lineFlagsOf(files: readonly SkillFile[]): Map<string, Set<Flag>> {
  const [skillMd, ...scripts] = files;
  const safety = new Set<Flag>(safetyFlags(lineFlags, currentRubric('skill')));
  const flagsAt = new Map<string, Set<Flag>>();
  for (const { file, line, flag } of flaggedLines(skillMd?.text ?? '', scripts))
    if (safety.has(flag)) flagsAt.set(`${file}:${line}`, (flagsAt.get(`${file}:${line}`) ?? new Set()).add(flag));
  return flagsAt;
}

/** The change of one file, with the flags of its added lines; undefined for an unchanged file. */
function fileChange(path: string, before: string[], after: string[], flagsAt: ReadonlyMap<string, Set<Flag>>) {
  const textFlagged = path === 'SKILL.md' ? textFlagsByLine(after) : [];
  const flagsOf = (line: number) =>
    [...new Set([...(flagsAt.get(`${path}:${line}`) ?? []), ...(textFlagged[line - 1] ?? [])])].toSorted(byCodeUnits);
  const { added, removed } = addedLines(before, after, (line) => flagsOf(line).length > 0);
  if (added.length === 0 && removed === 0) return undefined;
  const flagged = added.flatMap((line) => {
    const flags = flagsOf(line);
    return flags.length === 0 ? [] : [{ line, flags }];
  });
  return { added: added.length, removed, flagged };
}

/** The lines of a file; the newline that ends the last line starts no line of its own. */
function linesOf(files: readonly SkillFile[], path: string): string[] {
  const text = files.find((file) => file.path === path)?.text ?? '';
  return text === '' ? [] : text.replace(/\n$/, '').split('\n');
}

/** At most ten files, those with flagged lines first, each with its first ten flagged lines, in code unit order. */
function capped(files: readonly ChangedFile[]): ChangedFile[] {
  return files
    .toSorted((first, second) => Number(second.flagged.length > 0) - Number(first.flagged.length > 0))
    .slice(0, maxChangeEntries)
    .map((file) => ({
      path: file.path,
      added: file.added,
      removed: file.removed,
      flagged: file.flagged.slice(0, maxChangeEntries),
    }))
    .toSorted((first, second) => byCodeUnits(first.path, second.path));
}

/**
 * The instruction files whose lines changed from `before` to `after`, capped as the record holds them; an added line
 * carries the flags the line checks raise for it in `after`, and the text checks for a line of SKILL.md.
 */
export function instructionChanges(before: readonly SkillFile[], after: readonly SkillFile[]): ChangedFile[] {
  const flagsAt = lineFlagsOf(after);
  const changed = new Map<string, ChangedFile>();
  for (const path of new Set([...before, ...after].map((file) => file.path))) {
    const change = fileChange(path, linesOf(before, path), linesOf(after, path), flagsAt);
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
  return capped([...changed.values()]);
}
