import { z } from 'zod';
import { count, dateTime, fitLabel, itemId, itemName, kind, licenseClass, registryName, tag } from './fields.ts';
import { summaryText } from './summary.ts';

const row = z.strictObject({
  id: itemId,
  kind,
  name: itemName,
  owner: itemName.optional(),
  repo: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,100}$/)
    .optional()
    .describe('The name of the GitHub repository that holds the item, whose owner is `owner`.'),
  score: z.number().min(0).max(100).optional(),
  stars: count.optional(),
  starsGained30d: z
    .int()
    .optional()
    .describe(
      'Current stars minus the newest snapshot 30 or more days before the run date; negative when unstars outweigh stars; absent while no snapshot is that old.',
    ),
  licenseClass: z
    .enum([...licenseClass.options, 'withheld'])
    .describe('The class of the license; `withheld` where the license field of the item withholds the license.'),
  fit: fitLabel,
  listedOfficial: z.boolean(),
  fromMakers: z.literal(true).optional().describe('The item lives in a repository of the makers of this Directory.'),
  pushedAt: dateTime.optional(),
  archived: z.boolean(),
  flagCount: count,
  tags: z.array(tag),
  summary: summaryText.optional().describe(`The text of the item record's summary. ${summaryText.description}`),
});

/** `index.json`: one compact row per item for the list page. */
export const indexFile = z.strictObject({
  schemaVersion: z.literal(1),
  items: z.array(
    // An MCP server keeps its registry name, which may be longer than the names of the other kinds.
    z.discriminatedUnion('kind', [
      row.extend({ kind: z.literal('mcp-server'), name: registryName }),
      row.extend({ kind: kind.exclude(['mcp-server']) }),
    ]),
  ),
});
