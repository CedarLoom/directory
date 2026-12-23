import { z } from 'zod';
import {
  category,
  codingAgent,
  count,
  dateTime,
  fitLabel,
  itemId,
  itemName,
  laterAgents,
  licenseClass,
  registryName,
  tag,
  v1Kind,
} from './fields.ts';
import { fitReason, summaryText } from './summary.ts';

const row = z.strictObject({
  id: itemId,
  kind: v1Kind,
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
  flagCount: count.describe(
    'The safety flags of the record: the flags its rubric takes points off for. Information labels are not counted.',
  ),
  tags: z.array(tag),
  summary: summaryText.optional().describe(`The text of the item record's summary. ${summaryText.description}`),
});

const mcpServerRow = row.extend({ kind: z.literal('mcp-server'), name: registryName });

const skillRow = row.extend({
  kind: z.literal('skill'),
  installs: count.optional().describe("All-time installs reported on skills.sh, part of a skill's score."),
});

// Versions 2 to 7 also hold the figures of the skills.sh Trending and Hot boards.
const v2SkillRow = skillRow.extend({
  installs24h: count
    .optional()
    .describe('24-hour installs on the skills.sh Trending board; never counted in the score.'),
  hotChange24h: z
    .int()
    .optional()
    .describe('24-hour install gain on the skills.sh Hot board; never counted in the score.'),
  hotRank: z
    .int()
    .min(1)
    .optional()
    .describe('1-based rank on the skills.sh Hot board, preserving exact Hot order across equal gains.'),
});

// Version 3 adds the reason of the fit label, so a reader of an earlier index never meets it.
const v3Fields = {
  fitReason: fitReason
    .optional()
    .describe(`The reason of \`fit\`; absent for \`not-assessed\`. ${fitReason.description}`),
};

const assessedFit = fitLabel.exclude(['not-assessed']);

// Two strict objects per row kind, so the JSON Schema holds the rule too: `fitReason` is absent for `not-assessed`.
function reasonedRow<S extends z.ZodRawShape>(schema: z.ZodObject<S>) {
  return z.discriminatedUnion('fit', [
    schema.extend({ fit: z.literal('not-assessed'), fitReason: z.never().optional() }),
    schema.extend({ fit: assessedFit, ...v3Fields }),
  ]);
}

const agentsDescription = "The `agents` of the item's record: the coding agents it works in.";

// Version 4 adds the agents of skills and plugins, so a reader of an earlier index never meets them.
const v4Fields = {
  ...v3Fields,
  agents: z.array(codingAgent.exclude(laterAgents)).describe(agentsDescription),
};

const v5Extra = {
  agents: z.array(codingAgent).describe(agentsDescription),
  category: category.optional().describe("The `category` of the item's record: the area it serves."),
};

// Version 5 adds the category and the later agents, so a reader of an earlier index never meets them.
const v5Fields = {
  ...v3Fields,
  ...v5Extra,
};

const reasonedServerRow = reasonedRow(mcpServerRow);
const reasonedPluginRow = reasonedRow(row.extend({ kind: z.literal('plugin'), ...v5Extra }));
const reasonedOtherRow = reasonedRow(row.extend({ kind: v1Kind.exclude(['mcp-server', 'skill', 'plugin']) }));
const extensionRow = reasonedRow(
  row.extend({ kind: z.literal('extension'), score: z.never().optional(), category: v5Extra.category }),
);

// The rows of version 6, which version 7 keeps.
const v6Rows = [
  reasonedServerRow,
  reasonedRow(v2SkillRow.extend(v5Extra)),
  reasonedPluginRow,
  reasonedOtherRow,
] as const;

/** `index.json`: one compact row per item for the list page. */
export const indexFile = z.discriminatedUnion('schemaVersion', [
  z.strictObject({
    schemaVersion: z.literal(1),
    items: z.array(
      // An MCP server keeps its registry name, which may be longer than the names of the other kinds.
      z.discriminatedUnion('kind', [mcpServerRow, row.extend({ kind: v1Kind.exclude(['mcp-server']) })]),
    ),
  }),
  z.strictObject({
    schemaVersion: z.literal(2),
    items: z.array(
      z.discriminatedUnion('kind', [
        mcpServerRow,
        v2SkillRow,
        row.extend({ kind: v1Kind.exclude(['mcp-server', 'skill']) }),
      ]),
    ),
  }),
  z.strictObject({
    schemaVersion: z.literal(3),
    items: z.array(
      z.discriminatedUnion('kind', [
        mcpServerRow.extend(v3Fields),
        v2SkillRow.extend(v3Fields),
        row.extend({ kind: v1Kind.exclude(['mcp-server', 'skill']), ...v3Fields }),
      ]),
    ),
  }),
  z.strictObject({
    schemaVersion: z.literal(4),
    items: z.array(
      z.discriminatedUnion('kind', [
        mcpServerRow.extend(v3Fields),
        v2SkillRow.extend(v4Fields),
        row.extend({ kind: z.literal('plugin'), ...v4Fields }),
        row.extend({ kind: v1Kind.exclude(['mcp-server', 'skill', 'plugin']), ...v3Fields }),
      ]),
    ),
  }),
  z.strictObject({
    schemaVersion: z.literal(5),
    items: z.array(
      z.discriminatedUnion('kind', [
        mcpServerRow.extend(v3Fields),
        v2SkillRow.extend(v5Fields),
        row.extend({ kind: z.literal('plugin'), ...v5Fields }),
        row.extend({ kind: v1Kind.exclude(['mcp-server', 'skill', 'plugin']), ...v3Fields }),
      ]),
    ),
  }),
  // Version 6 enforces in both zod and the JSON Schema that `fitReason` is absent for `not-assessed`.
  z.strictObject({
    schemaVersion: z.literal(6),
    items: z.array(z.discriminatedUnion('kind', [...v6Rows])),
  }),
  // Version 7 adds the rows of CedarLoom extensions, with a category and no score.
  z.strictObject({
    schemaVersion: z.literal(7),
    items: z.array(z.discriminatedUnion('kind', [...v6Rows, extensionRow])),
  }),
  // Version 8 drops the figures of the skills.sh Trending and Hot boards.
  z.strictObject({
    schemaVersion: z.literal(8),
    items: z.array(
      z.discriminatedUnion('kind', [
        reasonedServerRow,
        reasonedRow(skillRow.extend(v5Extra)),
        reasonedPluginRow,
        reasonedOtherRow,
        extensionRow,
      ]),
    ),
  }),
]);
