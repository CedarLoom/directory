import { gitSha, githubAvatarUrl, tag as recordTag, versionLabel } from '@directory/contracts';
import { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import type { Repository } from './github-contents.ts';
import { queryEach } from './github-graphql.ts';
import { parseRepository, repositoryId } from './github-location.ts';
import type { HttpClient } from './http-client.ts';
import type { Renames } from './repository-renames.ts';

const factsAnswer = z
  .object({
    nameWithOwner: z
      .string()
      .transform((value) => parseRepository(value))
      .pipe(z.object({ owner: z.string(), repo: z.string() })),
    stargazerCount: z.int().nonnegative(),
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

function toFacts(answer: FactsAnswer): RepositoryFacts {
  const license = answer.licenseInfo?.spdxId;
  const avatar = githubAvatarUrl.safeParse(answer.owner.avatarUrl);
  return {
    stars: answer.stargazerCount,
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

const fragments = `fragment Facts on Repository { nameWithOwner stargazerCount description pushedAt isArchived licenseInfo { spdxId } owner { kind: __typename avatarUrl } defaultBranchRef { target { ... on Commit { oid history(since: $since) { totalCount } } } } latestRelease { tagName publishedAt } repositoryTopics(first: 20) { nodes { topic { name } } } }`;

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
    batchSize: 50,
  });
  const facts = new Map<string, RepositoryFacts>();
  const renames: Renames = new Map();
  for (const [index, repository] of repositories.entries()) {
    const answer = factsAnswer.parse(answers[index]);
    if (answer === null) continue;
    const current = repositoryId(answer.nameWithOwner);
    facts.set(current, toFacts(answer));
    if (repositoryId(repository) !== current) renames.set(repositoryId(repository), answer.nameWithOwner);
  }
  return { facts, renames };
}
