import { officialMarketplace } from '@directory/contracts';
import type { ItemRecord } from '../data-types.ts';

/** The list facts of an item that its record holds, read the way the collector writes its list row. */
export function summaryFacts(record: Pick<ItemRecord, 'license' | 'listedIn' | 'flags'>) {
  return {
    licenseClass: record.license.withheld === true ? ('withheld' as const) : record.license.class,
    listedOfficial: record.listedIn.includes(officialMarketplace),
    // The official listing adds points, so the safety line does not count it as a flag.
    flagCount: record.flags.filter((flag) => flag !== 'listed-official-marketplace').length,
  };
}
