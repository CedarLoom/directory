import type { ItemRecord } from '../data-types.ts';

/** Whether a file shows that the item works in Codex: its `agents`, or `codexSupport` in a record of an earlier version. */
export const worksInCodex = ({ agents, codexSupport }: Pick<ItemRecord, 'agents' | 'codexSupport'>): boolean =>
  agents?.includes('codex') ?? codexSupport === true;
