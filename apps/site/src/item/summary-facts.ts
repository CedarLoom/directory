import { officialMarketplace } from '@directory/contracts';
import type { Flag, ItemRecord } from '../data-types.ts';

/** The flags the safety line counts: the official listing adds points, so it is not counted as a flag. */
export function countedFlags(flags: readonly Flag[]): Flag[] {
  return flags.filter((flag) => flag !== 'listed-official-marketplace');
}

/** The list facts of an item that its record holds, read the way the collector writes its list row. */
export function summaryFacts(record: Pick<ItemRecord, 'license' | 'listedIn' | 'flags'>) {
  return {
    licenseClass: record.license.withheld === true ? ('withheld' as const) : record.license.class,
    listedOfficial: record.listedIn.includes(officialMarketplace),
    flagCount: countedFlags(record.flags).length,
  };
}
