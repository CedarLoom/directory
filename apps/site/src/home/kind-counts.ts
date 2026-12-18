import type { Kind, MetaFile } from '../data-types.ts';
import { kinds } from '../vocabulary.ts';

/** Each listed kind with the run's count of its items; a meta.json from before the Directory listed a kind counts none. */
export function kindCounts(meta: MetaFile): { kind: Kind; count: number }[] {
  const counts: Partial<Record<Kind, number>> = meta.stats.itemsByKind;
  return kinds.map((kind) => ({ kind, count: counts[kind] ?? 0 }));
}
