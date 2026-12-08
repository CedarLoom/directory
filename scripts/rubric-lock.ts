// A released rubric never changes: refuses a `rubrics/lock.json` entry of the base commit that is changed or gone.
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { baseCommit } from './base-commit.ts';
import { git } from './git.ts';

const lock = z.record(z.string(), z.string());

/** Each entry of the base lock that the current lock changes or removes; an added entry passes. */
export function lockEdits(baseJson: unknown, currentJson: unknown): string[] {
  const base = lock.parse(baseJson);
  const current = new Map(Object.entries(lock.parse(currentJson)));
  return Object.entries(base).flatMap(([path, hash]) => {
    const now = current.get(path);
    if (now === undefined) return [`rubrics/${path}: removed from the lock`];
    return now === hash ? [] : [`rubrics/${path}: hash changed from ${hash} to ${now}`];
  });
}

if (import.meta.main) {
  const base = await baseCommit(git);
  const edits = lockEdits(
    JSON.parse(await git('show', `${base}:rubrics/lock.json`)),
    JSON.parse(await readFile('rubrics/lock.json', 'utf8')),
  );
  if (edits.length > 0) {
    console.error(`A released rubric never changes; release a new version instead:\n${edits.join('\n')}`);
    process.exit(1);
  }
  console.log(`rubrics/lock.json keeps every entry of ${base}.`);
}
