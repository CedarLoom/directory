import { isDeepStrictEqual } from 'node:util';
import { gitSha, githubAvatarUrl, tag as recordTag, versionLabel } from '@directory/contracts';
import { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import type { Repository } from './github-contents.ts';
import { queryEach } from './github-graphql.ts';
import { parseRepository, repositoryId } from './github-location.ts';
import type { HttpClient } from './http-client.ts';
import { readItemFiles } from './item-files.ts';
import type { Renames } from './repository-renames.ts';

const reactionGroup = z.object({ content: z.string(), reactors: z.object({ totalCount: z.int().nonnegative() }) });
const reactionNode = z.object({ reactionGroups: z.array(reactionGroup).nullish() }).nullable();
const countField = z.object({ totalCount: z.int().nonnegative() }).nullish();

const factsAnswer = z
  .object({
    nameWithOwner: z
      .string()
      .transform((value) => parseRepository(value))
      .pipe(z.object({ owner: z.string(), repo: z.string() })),
    stargazerCount: z.int().nonnegative(),
    forkCount: z.int().nonnegative().optional(),
    openIssues: countField,
    closedIssues: countField,
    recentIssues: z.object({ nodes: z.array(reactionNode).nullish() }).nullish(),
    recentReleases: z.object({ nodes: z.array(reactionNode).nullish() }).nullish(),
    description: z.string().nullable(),
    pushedAt: z.iso.datetime().nullable(),
    isArchived: z.boolean(),
    licenseInfo: z.object({ spdxId: z.string().nullable() }).nullable(),
    owner: z.object({ kind: z.enum(['User', 'Organization']), avatarUrl: z.string() }),
    defaultBranchRef: z
      .object({ target: z.object({ oid: gitSha, history: z.object({ totalCount: z.int() }) }) })
      .nullable(),
    latestRelease: z.object({ tagName: z.string(), publishedAt: z.iso.datetime().nullable() }).nullable(),
    repositoryTopics: z.object({ nodes: z.array(z.object({ topic: z.object({ name: z.string() }) })) }),
  })
  .nullable();
type FactsAnswer = NonNullable<z.infer<typeof factsAnswer>>;

interface Maintenance {
  pushedAt: string;
  recentCommits: 'none' | '1-4' | '5+';
  latestRelease?: { tag: string; date: string };
  archived: boolean;
  headSha: string;
}

export interface RepositoryFacts {
  stars: number;
  forks?: number;
  openIssues?: number;
  closedIssues?: number;
  positiveReactions?: number;
  negativeReactions?: number;
  ownerType: 'user' | 'organization';
  /** Absent when GitHub gives an avatar URL of another form. */
  ownerAvatarUrl?: string;
  /** GitHub's detected SPDX id; `NOASSERTION` when it found a license it could not name. */
  license?: string;
  /** Absent for an empty repository. */
  maintenance?: Maintenance;
  /** The repository's GitHub topics that are tags, in code unit order. */
  topics: string[];
  /** Third-party prose, only an input of the summary model; no record or file holds it. */
  description?: string;
  /**
   * The text of the root license file GitHub cannot name (`NOASSERTION`), when it is the one license file at the root
   * and the only file GitHub's license detection reads there; only matched against license templates, never stored.
   */
  rootLicenseText?: string;
}

// Commits in the 90 days before the run date.
const recentDays = 90;

function recentCommits(count: number): Maintenance['recentCommits'] {
  if (count === 0) return 'none';
  return count < 5 ? '1-4' : '5+';
}

function latestRelease(release: FactsAnswer['latestRelease']): Pick<Maintenance, 'latestRelease'> {
  const tag = versionLabel.safeParse(release?.tagName);
  // A tag that is no version label, such as one with spaces, is left out rather than stored.
  if (!tag.success || release?.publishedAt == null) return {};
  return { latestRelease: { tag: tag.data, date: release.publishedAt.slice(0, 10) } };
}

function maintenance({ pushedAt, defaultBranchRef, ...answer }: FactsAnswer): Pick<RepositoryFacts, 'maintenance'> {
  if (pushedAt === null || defaultBranchRef === null) return {};
  return {
    maintenance: {
      pushedAt,
      recentCommits: recentCommits(defaultBranchRef.target.history.totalCount),
      ...latestRelease(answer.latestRelease),
      archived: answer.isArchived,
      headSha: defaultBranchRef.target.oid,
    },
  };
}

const positiveContents = new Set(['THUMBS_UP', 'HEART', 'HOORAY', 'ROCKET']);
const negativeContents = new Set(['THUMBS_DOWN', 'CONFUSED']);

function reactionTotals(answer: FactsAnswer): { positiveReactions: number; negativeReactions: number } {
  const groups = [...(answer.recentIssues?.nodes ?? []), ...(answer.recentReleases?.nodes ?? [])].flatMap(
    (node) => node?.reactionGroups ?? [],
  );
  const sum = (allowed: ReadonlySet<string>) =>
    groups.reduce((total, group) => total + (allowed.has(group.content) ? group.reactors.totalCount : 0), 0);
  return { positiveReactions: sum(positiveContents), negativeReactions: sum(negativeContents) };
}

function receptionFacts(answer: FactsAnswer) {
  const { positiveReactions, negativeReactions } = reactionTotals(answer);
  return {
    ...(answer.forkCount === undefined ? {} : { forks: answer.forkCount }),
    ...(answer.openIssues == null ? {} : { openIssues: answer.openIssues.totalCount }),
    ...(answer.closedIssues == null ? {} : { closedIssues: answer.closedIssues.totalCount }),
    ...(positiveReactions > 0 ? { positiveReactions } : {}),
    ...(negativeReactions > 0 ? { negativeReactions } : {}),
  };
}

function toFacts(answer: FactsAnswer): RepositoryFacts {
  const license = answer.licenseInfo?.spdxId;
  const avatar = githubAvatarUrl.safeParse(answer.owner.avatarUrl);
  return {
    stars: answer.stargazerCount,
    ...receptionFacts(answer),
    ownerType: answer.owner.kind === 'User' ? 'user' : 'organization',
    ...(avatar.success ? { ownerAvatarUrl: avatar.data } : {}),
    ...(license == null ? {} : { license }),
    ...maintenance(answer),
    // A topic that opens with a digit, which GitHub allows, is no tag and is left out.
    topics: answer.repositoryTopics.nodes
      .map(({ topic }) => topic.name)
      .filter((name) => recordTag.safeParse(name).success)
      .toSorted(byCodeUnits),
    ...(answer.description === null || answer.description.trim() === '' ? {} : { description: answer.description }),
  };
}

const fragments = `fragment Facts on Repository { nameWithOwner stargazerCount forkCount openIssues: issues(states: OPEN) { totalCount } closedIssues: issues(states: CLOSED) { totalCount } recentIssues: issues(first: 10, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { reactionGroups { content reactors { totalCount } } } } recentReleases: releases(first: 5, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { reactionGroups { content reactors { totalCount } } } } description pushedAt isArchived licenseInfo { spdxId } owner { kind: __typename avatarUrl } defaultBranchRef { target { ... on Commit { oid history(since: $since) { totalCount } } } } latestRelease { tagName publishedAt } repositoryTopics(first: 20) { nodes { topic { name } } } }`;

/**
 * The text of the root license file of each repository, by id, where that file is the one license file at the root and
 * the only file GitHub's license detection reads there, as NOASSERTION may come from another one, such as PATENTS.
 */
async function rootLicenseTexts(client: HttpClient, repositories: ReadonlyMap<string, Repository>) {
  const roots = [...repositories].map(([id, repository]) => ({
    id,
    location: { ...repository, path: '', ref: 'HEAD' },
    file: '',
  }));
  const listings = await readItemFiles(client, roots, 'folders');
  const named = roots.flatMap((root, index) => {
    const [file, ...others] = listings[index]?.licenseFiles ?? [];
    const sole = file !== undefined && others.length === 0;
    return sole && isDeepStrictEqual(listings[index]?.detectedLicenseFiles, [file]) ? [{ ...root, file }] : [];
  });
  const reads = await readItemFiles(client, named, 'file');
  // A license file over the size cap stays unnamed.
  return new Map(
    named.flatMap(({ id }, index) => {
      const file = reads[index]?.file;
      return typeof file === 'object' && file.text !== undefined ? [[id, file.text]] : [];
    }),
  );
}

/**
 * Reads the facts of each repository, keyed by the id of its current name, as GitHub answers for a renamed repository
 * under its old name too, and the current names of the renamed ones; a repository GitHub does not find has none.
 */
export async function readFacts(
  client: HttpClient,
  repositories: readonly Repository[],
  runDate: string,
): Promise<{ facts: Map<string, RepositoryFacts>; renames: Renames }> {
  const since = new Date(Date.parse(runDate) - recentDays * 86_400_000).toISOString();
  const answers = await queryEach(client, repositories, {
    name: 'Facts',
    variables: { owner: 'String!', name: 'String!' },
    field: (variable) => `repository(owner: ${variable('owner')}, name: ${variable('name')}) { ...Facts }`,
    values: ({ owner, repo }) => ({ owner, name: repo }),
    fragments,
    shared: { types: { since: 'GitTimestamp!' }, values: { since } },
    // GitHub answers RESOURCE_LIMITS_EXCEEDED for the reaction groups of 50 starred repositories at once; 25 pass.
    batchSize: 25,
  });
  const facts = new Map<string, RepositoryFacts>();
  const renames: Renames = new Map();
  const unnamed = new Map<string, Repository>();
  for (const [index, repository] of repositories.entries()) {
    const answer = factsAnswer.parse(answers[index]);
    if (answer === null) continue;
    const current = repositoryId(answer.nameWithOwner);
    const found = toFacts(answer);
    facts.set(current, found);
    if (found.license === 'NOASSERTION') unnamed.set(current, answer.nameWithOwner);
    if (repositoryId(repository) !== current) renames.set(repositoryId(repository), answer.nameWithOwner);
  }
  for (const [id, text] of await rootLicenseTexts(client, unnamed)) {
    const found = facts.get(id);
    if (found !== undefined) facts.set(id, { ...found, rootLicenseText: text });
  }
  return { facts, renames };
}
