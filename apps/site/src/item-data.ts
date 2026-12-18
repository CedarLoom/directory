import { readData } from './data-files.ts';
import type { Kind } from './data-types.ts';
import { type Item, loadItem as loadItemWith } from './item/load-item.ts';
import { loadRubric } from './method/rubrics.ts';

/** An item's data, read from the published data files; undefined for an id the data does not hold. */
export function loadItem(kind: Kind, id: string): Promise<Item | undefined> {
  return loadItemWith(kind, id, readData, loadRubric);
}
