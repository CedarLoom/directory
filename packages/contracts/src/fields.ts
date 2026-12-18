import deprecatedSpdxIds from 'spdx-license-ids/deprecated.json' with { type: 'json' };
import spdxIds from 'spdx-license-ids/index.json' with { type: 'json' };
import { z } from 'zod';

// Records hold no third-party prose: every string is an id, a name, a URL, a date, a value of an own vocabulary or a
// generated summary in the Directory's own words.

const v1Kinds = ['marketplace', 'plugin', 'skill', 'agent', 'hook', 'mcp-server', 'output-style'] as const;
/** The kinds of the first published data, which earlier file versions, kept histories and released rubrics name. */
export const v1Kind = z.enum(v1Kinds);
/** The kinds the Directory writes scored records of, each with its rubric. */
export const kind = v1Kind.extract(['marketplace', 'plugin', 'skill']);
/** Every kind the Directory writes records of: the scored kinds and `extension`, a CedarLoom extension, which no rubric scores. */
export const recordKind = z.enum([...kind.options, 'extension']);
/** The extension points of a CedarLoom extension's `cedarloom-extension.json`. */
export const extensionPoint = z.enum([
  'commands',
  'views',
  'actions',
  'settings',
  'providers',
  'agentPlugins',
  'checks',
]);

/** The coding agents a skill or plugin works in, by the files it ships; Orca is the agent IDE that runs Orca plugins. */
export const codingAgent = z.enum(['claude-code', 'codex', 'antigravity', 'opencode', 'copilot-cli', 'orca']);
/** The agents of `codingAgent` that the record and index versions before them never name. */
export const laterAgents = ['copilot-cli', 'orca'] as const;

/** The area an item serves, one per item, from `curation/categories.json`. */
export const category = z.enum([
  'workflow',
  'memory-notes',
  'accounts-usage',
  'code-quality',
  'release-ci',
  'domain-tools',
]);

export const itemId = z
  .string()
  .max(200)
  .regex(/^[a-z0-9][a-z0-9._-]*$/);

/** The item's own identifier; 64 characters as the Agent Skills spec limits `name`. */
export const itemName = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/);

/** An MCP server's `<namespace>/<name>` as the MCP Registry allows it. */
export const registryName = z
  .string()
  .min(3)
  .max(200)
  .regex(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);

/** A GitHub repository as `<owner>/<repo>`. */
export const githubRepository = z.string().regex(/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/);

/** A field, event or signal name of an upstream format or a rubric. */
export const keyword = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);

export const tag = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);

const linkHosts = [
  'github.com',
  'registry.modelcontextprotocol.io',
  'www.npmjs.com',
  'pypi.org',
  'skills.sh',
  'claude.com',
];

/** https on an allow-listed host, no user info, port, query or fragment. */
export const httpsUrl = z
  .string()
  .max(512)
  .regex(
    new RegExp(
      `^https://(?:${linkHosts.map((host) => host.replaceAll('.', '\\.')).join('|')})(?:/[A-Za-z0-9._~%!$&'()*+,;=:@/-]*)?$`,
    ),
  );

/** A GitHub avatar of a user or organization as GitHub's API gives it. */
export const githubAvatarUrl = z
  .string()
  .regex(/^https:\/\/avatars\.githubusercontent\.com\/u\/[0-9]{1,20}\?(?:u=[0-9a-f]{40}&)?v=[0-9]{1,3}$/);

export const date = z.iso.date();
export const dateTime = z.iso.datetime();
export const count = z.int().nonnegative();

// Frontmatter fields and hook events are keys an author chooses; the cap keeps one file from filling a record with them.
const maxAuthorKeys = 64;

/** Keys an author chooses, such as frontmatter fields or hook events, at most 64. */
export const authorKeys = z.array(keyword).max(maxAuthorKeys);

/** A count per key an author chooses, at most 64 keys; `maxProperties` carries the cap into the JSON Schema. */
export const countPerAuthorKey = z
  .record(keyword, count)
  .superRefine((value, context) => {
    if (Object.keys(value).length > maxAuthorKeys)
      context.addIssue({ code: 'too_big', origin: 'object', maximum: maxAuthorKeys, inclusive: true, input: value });
  })
  .meta({ maxProperties: maxAuthorKeys });

export const share = z.number().min(0).max(1);
export const gitSha = z.string().regex(/^[0-9a-f]{40}$/);
export const semver = z.string().regex(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/);

/** A version, tag or ref as an upstream sets it. */
export const versionLabel = z.string().regex(/^[0-9A-Za-z][0-9A-Za-z._+/-]{0,63}$/);

// A version with an optional comparator: `>=2.1.0`, `^2.1`, `~3.0.0-beta.1`, `2.x` or `*`.
const rangeVersion = String.raw`(?:[<>]=?|[=~^])?v?[0-9xX*]+(?:\.[0-9xX*]+){0,2}(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?`;

/** A semver range as an upstream writes it, such as `>=2.1.0 <3`, `1.2 - 2.0` or `^2.1 || ~3.0`. */
export const versionRange = z
  .string()
  .max(64)
  .regex(new RegExp(`^${rangeVersion}(?:(?: +| *\\|\\| *| +- +)${rangeVersion})*$`));

// GitHub's license detection returns deprecated ids such as GPL-3.0; its NOASSERTION is stored as no `spdx` with class `none`.
export const spdxId = z.enum([...spdxIds, ...deprecatedSpdxIds]);

const v1SourceIds = [
  'official-marketplace',
  'community-marketplace',
  'anthropic-marketplaces',
  'github',
  'mcp-registry',
  'seeds',
] as const;
export const v1SourceId = z.enum(v1SourceIds);

const sourceIds = [...v1SourceIds, 'skills-sh', 'codex-marketplace'] as const;
export const sourceId = z.enum(sourceIds);
export type SourceId = z.infer<typeof sourceId>;
/** The sources of `meta.json` version 2 and 3, before the Codex marketplace. */
export const metaV2SourceId = sourceId.exclude(['codex-marketplace']);

const flags = [
  'hook-shell-command',
  'hook-session-start',
  'hook-match-all',
  'hook-http',
  'monitor-background-command',
  'lsp-server-command',
  'mod-module',
  'workflow-code',
  'bin-executables',
  'scripts-present',
  'network-indicator',
  'mcp-stdio-unpinned-package',
  'mcp-remote',
  'mcp-secrets-required',
  'mcp-headers-helper',
  'allowed-tools-unrestricted-bash',
  'hidden-unicode',
  'pipe-to-shell',
  'permission-bypass',
  'injection-phrase',
  'hidden-html-comment',
  'remote-instruction',
  'credential-access',
  'prompt-capture',
  'weakens-guardrails',
  'telemetry',
  'paid-promotion',
  'agent-inherits-all-tools',
  'install-command-source',
  'unpinned-source',
  'listed-official-marketplace',
  'high-stakes',
  'unknown-frontmatter-field',
  'unknown-manifest-key',
  'missing-file',
  'unknown-tool',
  'duplicate-instruction',
  'retired-model',
] as const;
export const flag = z.enum(flags);
// `high-stakes` labels a skill's topic: only a skill record holds it.
export const pluginFlag = flag.exclude(['high-stakes']);
// `unknown-manifest-key` labels a plugin.json: only a plugin record holds it.
export const skillFlag = flag.exclude(['unknown-manifest-key']);
// The flags of instruction text, which a flagged line may hold; the file labels mark no line.
export const instructionFlag = pluginFlag.exclude([
  'unknown-frontmatter-field',
  'unknown-manifest-key',
  'missing-file',
  'unknown-tool',
  'duplicate-instruction',
  'retired-model',
]);
// The information labels of a skill's and a plugin's instruction text: no record of another kind and no flagged line of
// a change holds them.
export const commonFlag = instructionFlag.exclude(['telemetry', 'paid-promotion']);

export const licenseClass = z.enum(['permissive', 'copyleft', 'source-available', 'none']);
export const fitLabel = z.enum(['complements', 'overlaps', 'may-conflict', 'not-assessed']);
