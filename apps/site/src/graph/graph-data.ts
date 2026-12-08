import { rows } from '../index-data.ts';
import { itemGraph } from './item-graph.ts';

// Only the graph page imports this module, so the listings stay out of the other pages' chunks.
export const graph = itemGraph(rows, import.meta.env.ITEM_LISTINGS);
