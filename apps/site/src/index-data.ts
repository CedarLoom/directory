import type { IndexFile, Row } from './data-types.ts';
import { isListedRow } from './vocabulary.ts';

// An eager glob of the whole index, for the list stories; the list pages read the rows of their kind.
const [index] = Object.values(import.meta.glob<IndexFile>('/data/v1/index.json', { eager: true, import: 'default' }));
if (index === undefined) throw new Error('data/v1/index.json is missing');

const rawItems: readonly IndexFile['items'][number][] = index.items;
export const rows: readonly Row[] = rawItems.filter(isListedRow);
