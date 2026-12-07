import type { Flag } from '../data-types.ts';

/** The flags the safety line counts: the official listing adds points, so it is not counted as a flag. */
export function countedFlags(flags: readonly Flag[]): Flag[] {
  return flags.filter((flag) => flag !== 'listed-official-marketplace');
}
