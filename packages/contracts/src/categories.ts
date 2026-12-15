import { z } from 'zod';
import { category, itemId } from './fields.ts';

/**
 * `curation/categories.json`: the area of each own item, by the id of the item, of its container or of its repository,
 * so one entry covers a whole plugin or repository and a more specific one overrides it.
 */
export const categoriesFile = z.strictObject({
  schemaVersion: z.literal(1),
  categories: z
    .record(itemId, category)
    .describe('The category of each item id, container id or repository id `gh.<owner>.<repo>`.'),
});

export type CategoriesFile = z.infer<typeof categoriesFile>;
