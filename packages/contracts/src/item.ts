import { z } from 'zod';
import {
  authorKeys,
  commonFlag,
  instructionFlag,
  count,
  countPerAuthorKey,
  date,
  dateTime,
  fitLabel,
  gitSha,
  githubAvatarUrl,
  githubRepository,
  httpsUrl,
  itemId,
  itemName,
  keyword,
  kind,
  licenseClass,
  pluginFlag,
  registryName,
  semver,
  share,
  skillFlag,
  sourceId,
  tag,
  v1SourceId,
  versionLabel,
  versionRange,
} from './fields.ts';
import { relativePath } from './marketplace-file.ts';
import { pin, sourceKind } from './plugin-source.ts';
import { spdxExpression } from './spdx-expression.ts';
import { droppedSummary, fitReason, itemReview, itemSummary } from './summary.ts';

// Strict objects throughout: a key outside the contract, such as a copied description, is refused.

// An item off the allow-listed hosts (a registry entry, a plugin on another git host) has no source link and no maintenance facts.
const links = z.strictObject({
  source: httpsUrl.optional(),
  homepage: httpsUrl.optional(),
  install: httpsUrl.optional(),
  registry: httpsUrl.optional(),
});

const maintenance = z.strictObject({
  pushedAt: dateTime,
  // Commit count in the 90 days before the run date, stored as a step so a quiet day does not change the record.
  recentCommits: z.enum(['none', '1-4', '5+']),
  latestRelease: z.strictObject({ tag: versionLabel, date }).optional(),
  archived: z.boolean(),
  headSha: gitSha,
});

const common = {
  schemaVersion: z
    .literal([1, 2])
    .describe('2 adds that a score part with `closedGate` has 0 points; the collector writes 2.'),
  id: itemId,
  name: itemName.describe(
    'The identifier of the item, never a display name: the manifest or frontmatter `name` of a marketplace, plugin, skill or agent, the registry name of an MCP server, the file stem of an output style (its frontmatter `name` is a display name), and for a hook the name of the plugin folder or repository that holds its hooks file.',
  ),
  links,
  container: itemId.optional(),
  listedIn: z.array(itemId),
  fromMakers: z
    .literal(true)
    .optional()
    .describe(
      'The item lives in a repository of the makers of this Directory, which lists its items whatever their rank and outside the places of each kind.',
    ),
  // Two strict objects, so the JSON Schema carries the withheld rule too: a withheld license has a manifest or frontmatter source, class `none` and no `spdx`.
  license: z.union([
    z.strictObject({
      spdx: spdxExpression.optional(),
      source: z.enum(['github-detected', 'manifest', 'frontmatter', 'license-file']).optional(),
      class: licenseClass,
      withheld: z.never().optional(),
    }),
    z.strictObject({
      spdx: z.never().optional(),
      source: z.enum(['manifest', 'frontmatter']),
      class: z.literal('none'),
      withheld: z
        .literal(true)
        .describe('The value at `source` withholds the license, such as UNLICENSED, NONE or proprietary.'),
    }),
  ]),
  maintenance: maintenance.optional(),
  ownerAvatarUrl: githubAvatarUrl.optional().describe('The avatar of the owner of the repository the item lives in.'),
  itemLastCommit: date
    .optional()
    .describe(
      "The date of the last commit at the item's ref that touched its folder or file, its whole repository at the root.",
    ),
  popularity: z.array(
    z.discriminatedUnion('signal', [
      z.strictObject({
        signal: z.literal('listed'),
        value: count,
        scope: z.enum(['item', 'repository', 'marketplace']),
        source: v1SourceId,
      }),
      // A pointer, not the value: the count lives in the popularity file, so a star change leaves the record as it is.
      z.strictObject({
        signal: z.enum(['stars', 'starsGained30d']),
        ref: itemId.describe('The id `gh.<owner>.<repo>` of the popularity file that holds the star snapshots.'),
        scope: z.literal('repository'),
        source: z.literal('github'),
      }),
    ]),
  ),
  signals: z.record(keyword, z.union([z.number(), z.boolean()])),
  flags: z.array(commonFlag),
  tags: z.array(tag),
  cedarloomFit: z.strictObject({ label: fitLabel, tags: z.array(tag) }),
  score: z
    .strictObject({
      rubric: z.strictObject({ kind, version: semver }),
      total: z.number().min(0).max(100),
      parts: z.array(
        z.strictObject({
          signal: keyword,
          points: z.number().min(0),
          max: z.number().min(0),
          closedGate: keyword
            .optional()
            .describe('The gate signal of the rubric that was not true or above 0, so the signal gave 0 points.'),
        }),
      ),
    })
    .optional()
    .describe('Stored apart from the raw signals; optional, and absent while no rubric has scored the record.'),
  provenance: z.array(v1SourceId),
  summary: itemSummary.optional(),
  droppedSummary: droppedSummary.optional(),
  changedAt: date,
};

// Version 2 adds the rule, so a version 1 record stays as its contract accepted it.
function closedGatesScoreNothing(
  record: {
    schemaVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
    score?: { parts: { points: number; closedGate?: string | undefined }[] } | undefined;
  },
  context: z.RefinementCtx,
): void {
  if (record.schemaVersion < 2) return;
  for (const [index, part] of (record.score?.parts ?? []).entries())
    if (part.closedGate !== undefined && part.points > 0)
      context.addIssue({
        code: 'custom',
        message: 'A part with a closed gate has 0 points.',
        path: ['score', 'parts', index],
      });
}

// Version 3 adds `skills-sh` to skill provenance, so version 1 and 2 records stay as their contracts accepted them.
function skillsShSourceRequiresV3(
  record: { schemaVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13; provenance: readonly string[] },
  context: z.RefinementCtx,
): void {
  if (record.schemaVersion >= 3) return;
  for (const [index, source] of record.provenance.entries())
    if (source === 'skills-sh')
      context.addIssue({
        code: 'custom',
        message: 'Provenance `skills-sh` requires schemaVersion 3.',
        path: ['provenance', index],
      });
}

/**
 * From `version` on, a record may hold `flags`, also on the flagged lines of `sinceLastRating`; a reader of an earlier
 * contract of its kind never meets them.
 */
function flagsFrom(version: number, flags: readonly string[]) {
  return (
    record: {
      schemaVersion: number;
      flags: readonly string[];
      sinceLastRating?:
        | { files?: readonly { flagged: readonly { flags: readonly string[] }[] }[] | undefined }
        | undefined;
    },
    context: z.RefinementCtx,
  ): void => {
    if (record.schemaVersion >= version) return;
    const lists = [
      { path: ['flags'], values: record.flags },
      ...(record.sinceLastRating?.files ?? []).flatMap((file, fileIndex) =>
        file.flagged.map((line, lineIndex) => ({
          path: ['sinceLastRating', 'files', fileIndex, 'flagged', lineIndex, 'flags'],
          values: line.flags,
        })),
      ),
    ];
    for (const { path, values } of lists)
      for (const [index, value] of values.entries())
        if (flags.includes(value))
          context.addIssue({
            code: 'custom',
            message: `Flag \`${value}\` requires schemaVersion ${version}.`,
            path: [...path, index],
          });
  };
}

// The kinds the collector writes store why an item has its fit label; a reader of an earlier contract never meets it.
const reasonedFit = z
  .strictObject({ label: fitLabel, tags: z.array(tag), reason: fitReason.optional() })
  .describe(
    "How the item fits beside CedarLoom: `may-conflict` from its always-on hooks or its skills or commands for planning, review, worktrees or merges, `complements` or `overlaps` from the summary model, which reads CedarLoom's capability list, else `not-assessed`.",
  );

/** From `version` on, an assessed label has a reason and `not-assessed` has none; before it, no fit has a reason. */
function fitReasonFrom(version: number) {
  return (
    record: { schemaVersion: number; cedarloomFit: { label: string; reason?: string | undefined } },
    context: z.RefinementCtx,
  ): void => {
    const { label, reason } = record.cedarloomFit;
    const wanted = record.schemaVersion >= version && label !== 'not-assessed';
    if (wanted === (reason !== undefined)) return;
    context.addIssue({
      code: 'custom',
      message: wanted
        ? `An assessed fit has a reason from schemaVersion ${version} on.`
        : `\`reason\` requires schemaVersion ${version} and an assessed fit.`,
      path: ['cedarloomFit', 'reason'],
    });
  };
}

/** From `version` on, a record may hold `keys`; a reader of an earlier contract of its kind never meets them. */
function fieldsFrom(version: number, keys: readonly string[]) {
  return (record: { schemaVersion: number } & Record<string, unknown>, context: z.RefinementCtx): void => {
    if (record.schemaVersion >= version) return;
    for (const key of keys)
      if (record[key] !== undefined)
        context.addIssue({ code: 'custom', message: `\`${key}\` requires schemaVersion ${version}.`, path: [key] });
  };
}

// Ten files of ten flagged lines keep a record far below the size cap of a data file, whatever a repository adds.
export const maxChangeEntries = 10;

const changedFile = z.strictObject({
  path: relativePath.describe(
    'The file in the item folder, such as `SKILL.md` or `scripts/run.sh`; `scripts/` for the scripts whose names are no such path.',
  ),
  added: count,
  removed: count,
  flagged: z
    .array(z.strictObject({ line: z.int().positive(), flags: z.array(commonFlag).min(1) }))
    .max(maxChangeEntries)
    .describe(
      'The first ten added lines that raise a safety flag of the line checks, one the rubric takes points off for, by line number in the file at `ratedCommit`.',
    ),
});

// The kinds the collector writes name the commit they rate; a reader of an earlier contract never meets it.
const rating = {
  ratedCommit: gitSha
    .optional()
    .describe(
      'The commit the collector read the item at, which the score rates: the commit the location names, or the head of the default branch; absent when the location names another branch or a tag.',
    ),
  sinceLastRating: z
    .strictObject({
      commit: gitSha.describe('The rated commit of the earlier rating.'),
      ownerChanged: z.literal(true).optional().describe('The repository moved to another owner since that rating.'),
      newAuthors: z
        .int()
        .positive()
        .optional()
        .describe(
          'The authors of the commits since that rating that touched the SKILL.md or the scripts folder, who have no earlier commit in the repository.',
        ),
      files: z
        .array(changedFile)
        .min(1)
        .max(maxChangeEntries)
        .optional()
        .describe(
          "Up to ten instruction files whose lines changed since that rating, those with flagged lines first, with counts and flags only: the lines' text stays in the repository.",
        ),
    })
    .refine(
      (change) => change.ownerChanged !== undefined || change.newAuthors !== undefined || change.files !== undefined,
      {
        message: 'A rating change names a new owner, new authors or changed files.',
      },
    )
    .optional()
    .describe(
      'What the last rating that found a change saw against the rating before it: changed instruction lines or a new owner; later ratings that find none keep it.',
    ),
};
const ratingKeys = Object.keys(rating);

export const instructionType = z.enum(['command', 'url', 'file-write', 'tool-request']);
// A hundred entries keep a record far below the size cap of a data file; the counts hold the full number.
export const maxInstructionEntries = 100;

const instructions = z
  .strictObject({
    counts: z.strictObject({ command: count, url: count, 'file-write': count, 'tool-request': count }),
    lines: z
      .array(
        z.strictObject({
          type: instructionType,
          path: relativePath.describe('The file in the skill folder, such as `SKILL.md` or `scripts/run.sh`.'),
          line: z.int().positive(),
        }),
      )
      .max(maxInstructionEntries)
      .describe(
        "The first hundred, by file (SKILL.md, then the scripts in code unit order), line and type, as the line patterns the Method page describes find them; the lines' text stays in the repository.",
      ),
  })
  .describe('The lines of the SKILL.md and scripts that run a command, name a URL, write a file or request a tool.');

// The run report names the same matches with the item id; the line's text stays in the repository.
const flagLines = z
  .array(z.strictObject({ flag: instructionFlag, file: relativePath.min(1), line: z.int().min(1) }))
  .optional()
  .describe(
    'Per flag of a line check, the first match: the file in the item folder and its line number, but not its text; a match in a file whose name is no path is left out.',
  );

// Token figures are estimates: characters divided by 4.
const tokens = z.strictObject({ metadata: count, body: count });
const toolClass = z.enum(['read', 'write', 'bash', 'web', 'mcp', 'agent', 'other']);
// Ten names keep a record and its item page short; the component counts hold the full number.
export const maxComponentNames = 10;
const componentNames = z.array(itemName).max(maxComponentNames);
export const marketplaceRecord = z
  .strictObject({
    ...common,
    kind: z.literal('marketplace'),
    pluginCount: count,
    sourceKinds: z.record(sourceKind, count),
    pinnedShare: share,
    ownerType: z.enum(['user', 'organization']),
  })
  .superRefine(closedGatesScoreNothing);

export const pluginRecord = z
  .strictObject({
    ...common,
    flags: z.array(pluginFlag),
    schemaVersion: z
      .literal([1, 2, 3, 4, 5, 6, 7, 8])
      .describe(
        '2 adds that a score part with `closedGate` has 0 points; 3 adds `engineRange` and `optionalDependencies`; 4 adds `cedarloomFit.reason`; 5 adds `ratedCommit` and `sinceLastRating`; 6 adds the flags `telemetry` and `paid-promotion`; 7 adds the flag `weakens-guardrails` and `flagLines`; 8 adds the flags `unknown-frontmatter-field` and `unknown-manifest-key`; the collector writes 8.',
      ),
    ...rating,
    flagLines,
    kind: z.literal('plugin'),
    cedarloomFit: reasonedFit,
    version: versionLabel.optional(),
    engineRange: versionRange
      .optional()
      .describe(
        'The Claude Code versions the plugin states it works on, `engines["claude-code"]` of plugin.json as written.',
      ),
    optionalDependencies: componentNames
      .min(1)
      .optional()
      .describe(
        'The first ten plugin names in code unit order of `optionalDependencies` in plugin.json that pass the item name pattern, without a `@marketplace` suffix; absent when plugin.json names none.',
      ),
    components: z.strictObject({
      skills: count,
      agents: count,
      commands: count,
      hooksByEvent: countPerAuthorKey,
      mcpServersByTransport: z.partialRecord(z.enum(['stdio', 'http', 'sse']), count),
      lspServers: count,
      outputStyles: count,
      monitors: count,
      binFiles: count,
    }),
    componentNames: z
      .strictObject({
        skills: componentNames,
        agents: componentNames,
        commands: componentNames,
        mcpServers: componentNames,
      })
      .optional()
      .describe(
        'The first ten names in code unit order of each kind of component that passes the item name pattern: the folder of each skill, the file stem of each agent and command, the key of a command in a `commands` map, and the key of each MCP server.',
      ),
    requestedTools: z
      .strictObject({
        toolClasses: z.array(toolClass),
        agentInheritsAllTools: z
          .boolean()
          .describe('An agent of the plugin declares no `tools`, so it inherits every tool of the session.'),
      })
      .optional()
      .describe(
        'The tool classes the `allowed-tools` of the plugin skills and the `tools` of its agents name, together; absent when a SKILL.md or agent file of the plugin could not be read.',
      ),
    codexSupport: z
      .boolean()
      .optional()
      .describe(
        'The plugin folder holds `.codex-plugin/plugin.json`, the Codex compatibility manifest (https://developers.openai.com/plugins/build/plugins); false means only that this was not shown, as the portable root `plugin.json` that Codex also reads is not counted.',
      ),
    dependencies: z.array(itemId),
    hasEvals: z.boolean(),
    sourceKind,
    pin,
    installs: z
      .array(
        z.strictObject({
          marketplace: itemId.describe('The id of the marketplace, as `listedIn` holds it.'),
          repository: githubRepository.describe('The repository that `/plugin marketplace add` names.'),
          name: itemName.describe('The `name` of the marketplace file, which `/plugin install <plugin>@<name>` names.'),
          plugin: itemName.describe(
            'The name of the marketplace entry, which `/plugin install <plugin>@<name>` names.',
          ),
        }),
      )
      .optional()
      .describe('The marketplaces on GitHub that list the plugin, by id, with what their install commands name.'),
  })
  .superRefine(closedGatesScoreNothing)
  .superRefine(fieldsFrom(3, ['engineRange', 'optionalDependencies']))
  .superRefine(fieldsFrom(5, ratingKeys))
  .superRefine(fitReasonFrom(4))
  .superRefine(flagsFrom(6, ['telemetry', 'paid-promotion']))
  .superRefine(flagsFrom(7, ['weakens-guardrails']))
  .superRefine(fieldsFrom(7, ['flagLines']))
  .superRefine(flagsFrom(8, ['unknown-frontmatter-field', 'unknown-manifest-key']));

export const skillRecord = z
  .strictObject({
    ...common,
    flags: z.array(skillFlag),
    schemaVersion: z
      .literal([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
      .describe(
        '2 adds that a score part with `closedGate` has 0 points; 3 adds `skills-sh` to `provenance`; 4 adds the flags `hidden-unicode`, `pipe-to-shell` and `permission-bypass`; 5 adds `cedarloomFit.reason`; 6 adds the flags `injection-phrase`, `hidden-html-comment`, `remote-instruction`, `credential-access` and `prompt-capture`; 7 adds `ratedCommit`, `sinceLastRating` and `instructionHash`; 8 adds the flags `telemetry` and `paid-promotion`; 9 adds the flag `weakens-guardrails` and `flagLines`; 10 adds the flag `high-stakes`; 11 adds the flags `unknown-frontmatter-field` and `missing-file`; 12 adds `words`, `scriptLines` and `instructions`; 13 adds `review`; the collector writes 13.',
      ),
    ...rating,
    instructionHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional()
      .describe(
        'The content hash of the instruction files the collector read, the SKILL.md and the scripts by path, so a later run tells whether their text changed.',
      ),
    provenance: z.array(sourceId),
    kind: z.literal('skill'),
    cedarloomFit: reasonedFit,
    frontmatterFields: authorKeys,
    bodyLines: count,
    words: count.optional().describe('The words of the SKILL.md, frontmatter included: runs of non-blank characters.'),
    scriptLines: count
      .optional()
      .describe('The non-blank lines of the scripts folder files the collector read, which leaves out binary files.'),
    instructions: instructions.optional(),
    tokens,
    allowedTools: z.array(toolClass),
    codexSupport: z
      .boolean()
      .optional()
      .describe(
        'The SKILL.md frontmatter has a `name` and a `description`, the fields Codex requires (https://learn.chatgpt.com/docs/build-skills); false means only that this was not shown.',
      ),
    files: z.strictObject({ scripts: count, references: count, assets: count }),
    copyFrom: z
      .strictObject({
        repository: githubRepository,
        path: relativePath.describe('The skill folder in the repository; empty for the repository root.'),
        commit: gitSha,
      })
      .optional()
      .describe(
        'The skill folder at the commit the collector read, to copy into a skills folder; absent when the location names a branch or tag rather than a commit or the default branch.',
      ),
    flagLines,
    review: itemReview.optional(),
  })
  .superRefine(closedGatesScoreNothing)
  .superRefine(skillsShSourceRequiresV3)
  .superRefine(flagsFrom(4, ['hidden-unicode', 'pipe-to-shell', 'permission-bypass']))
  .superRefine(
    flagsFrom(6, [
      'injection-phrase',
      'hidden-html-comment',
      'remote-instruction',
      'credential-access',
      'prompt-capture',
    ]),
  )
  .superRefine(fitReasonFrom(5))
  .superRefine(fieldsFrom(7, [...ratingKeys, 'instructionHash']))
  .superRefine(flagsFrom(8, ['telemetry', 'paid-promotion']))
  .superRefine(flagsFrom(9, ['weakens-guardrails']))
  .superRefine(fieldsFrom(9, ['flagLines']))
  .superRefine(flagsFrom(10, ['high-stakes']))
  .superRefine(flagsFrom(11, ['unknown-frontmatter-field', 'missing-file']))
  .superRefine(fieldsFrom(12, ['words', 'scriptLines', 'instructions']))
  .superRefine(fieldsFrom(13, ['review']));

export const agentRecord = z
  .strictObject({
    ...common,
    kind: z.literal('agent'),
    toolsDeclared: z.boolean(),
    toolClasses: z.array(toolClass),
    modelSet: z.boolean(),
    tokens,
  })
  .superRefine(closedGatesScoreNothing);

export const hookRecord = z
  .strictObject({
    ...common,
    kind: z.literal('hook'),
    events: authorKeys,
    handlerTypes: z.array(z.enum(['command', 'http', 'prompt', 'agent'])),
    commandForms: z.array(z.enum(['shell', 'exec'])),
    matcherBreadth: z.enum(['match-all', 'specific', 'none']),
  })
  .superRefine(closedGatesScoreNothing);

export const mcpServerRecord = z
  .strictObject({
    ...common,
    schemaVersion: z
      .literal([1, 2, 3, 4])
      .describe(
        '2 adds that a score part with `closedGate` has 0 points; 3 adds `cedarloomFit.reason`; 4 adds `ratedCommit` and `sinceLastRating`; the collector writes 4.',
      ),
    ...rating,
    kind: z.literal('mcp-server'),
    cedarloomFit: reasonedFit,
    name: registryName.describe('The registry name of the MCP server, `<namespace>/<name>`.'),
    links: links.extend({ registry: httpsUrl }),
    version: versionLabel.optional().describe('The registry version; absent when it is no version label.'),
    registryStatus: z.enum(['active', 'deprecated']),
    transports: z.array(z.enum(['stdio', 'streamable-http', 'sse'])),
    packageRegistryTypes: z.array(z.enum(['npm', 'pypi', 'oci', 'nuget', 'mcpb', 'cargo'])),
    versionPinned: z
      .boolean()
      .describe('Every package names an exact version; also true for a server without packages.'),
    requiredSecrets: count,
    remoteHosts: count,
  })
  .superRefine(closedGatesScoreNothing)
  .superRefine(fitReasonFrom(3))
  .superRefine(fieldsFrom(4, ratingKeys));

export const outputStyleRecord = z
  .strictObject({
    ...common,
    kind: z.literal('output-style'),
    tokens: count,
    frontmatterFields: authorKeys,
  })
  .superRefine(closedGatesScoreNothing);

/** A record of any kind. */
export type ItemRecord = z.infer<
  | typeof marketplaceRecord
  | typeof pluginRecord
  | typeof skillRecord
  | typeof agentRecord
  | typeof hookRecord
  | typeof mcpServerRecord
  | typeof outputStyleRecord
>;
