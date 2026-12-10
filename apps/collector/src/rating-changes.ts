import { mcpServerRecord, pluginRecord, skillRecord } from '@directory/contracts';
import { z } from 'zod';
import type { DataFiles } from './data-files.ts';
import { type ItemAnswer, queryEachApart } from './github-graphql.ts';
import type { HttpClient } from './http-client.ts';
import { instructionChanges } from './instruction-changes.ts';
import { itemFile, itemFilesQuery } from './item-files.ts';
import type { ItemRecord } from './records.ts';
import { earlierNames, type Renames } from './repository-renames.ts';

const contracts = { skill: skillRecord, plugin: pluginRecord, 'mcp-server': mcpServerRecord } as const;

type Rating = NonNullable<ItemRecord['value']['sinceLastRating']>;

interface Earlier {
  record: ItemRecord;
  /** The rated commit of this run and of the earlier rating. */
  current: string;
  commit: string;
  hash: string | undefined;
  kept: Rating | undefined;
  ownerChanged: boolean;
}

const ownerOf = (repositoryId: string) => repositoryId.split('.')[1];

/** Whether the repository the published record's popularity pointer names has another owner than the current one. */
function ownerChanged(published: { popularity: readonly ({ ref: string } | object)[] }, repository: string): boolean {
  const before = published.popularity.flatMap((entry) => ('ref' in entry ? [entry.ref] : []))[0];
  return before !== undefined && ownerOf(before) !== ownerOf(repository);
}

/** The earlier rating of each record that has one with a rated commit, while this one has a rated commit too. */
function earlierRatings(records: readonly ItemRecord[], previous: DataFiles, renames: Renames): Earlier[] {
  const earlier = earlierNames(renames);
  return records.flatMap((record) => {
    const names = earlier.get(record.repository) ?? [];
    // An MCP server keeps its registry id over a rename; other ids start with the repository's.
    const ids = [
      record.id,
      ...(record.kind === 'mcp-server'
        ? []
        : names.map((name) => `${name}${record.id.slice(record.repository.length)}`)),
    ];
    const text = ids
      .map((id) => previous.get(`records/${record.kind}/${id}.json`))
      .find((found) => found !== undefined);
    const current = record.value.ratedCommit;
    if (text === undefined || current === undefined) return [];
    const published = contracts[record.kind].parse(JSON.parse(text));
    if (published.ratedCommit === undefined) return [];
    return [
      {
        record,
        current,
        commit: published.ratedCommit,
        hash: 'instructionHash' in published ? published.instructionHash : undefined,
        kept: published.sinceLastRating,
        ownerChanged: ownerChanged(published, record.repository),
      },
    ];
  });
}

const textChanged = ({ record, hash }: Earlier) =>
  hash !== undefined && 'instructionHash' in record.value && record.value.instructionHash !== hash;

// GitHub answers an object of another type without `history` and may answer null for a node.
const history = <T extends z.ZodType>(node: T) => z.object({ nodes: z.array(node.nullable()).nullish() }).optional();
const authorNode = z.object({ oid: z.string(), author: z.object({ email: z.string().nullable() }).nullable() });
const oidNode = z.object({ oid: z.string() });
const historyAnswer = z
  .object({
    current: z.object({ skill: history(authorNode), scripts: history(authorNode) }).nullable(),
    earlier: z.object({ skill: history(oidNode), scripts: history(oidNode) }).nullable(),
  })
  .nullable();

const authoredAnswer = z.object({ object: z.object({ history: history(oidNode) }).nullable() }).nullable();

// shortcut: reads the last 50 commits that touched each instruction path; more since the earlier rating count their authors only.
const historyDepth = 50;

interface Located {
  location: ItemRecord['location'];
  current: string;
  commit: string;
}

const instructionPaths = ['skill', 'scripts'] as const;

type AuthorNode = z.infer<typeof authorNode>;

/** The commits of a path's history before `last`, its last commit at the earlier rated commit; all without it. */
function commitsSince(
  nodes: readonly (AuthorNode | null)[] | null | undefined,
  last: string | undefined,
): AuthorNode[] {
  const found = (nodes ?? []).flatMap((node) => (node === null ? [] : [node]));
  const at = found.findIndex(({ oid }) => oid === last);
  return at === -1 ? found : found.slice(0, at);
}

/**
 * The emails of the authors of the commits that touched the SKILL.md or the scripts folder after their last commit at
 * the earlier rated commit, one per email in any case; none where GitHub does not hold either commit.
 */
function authorsSince(read: ItemAnswer | undefined): string[] | undefined {
  if (read === undefined || 'error' in read) return undefined;
  const answer = historyAnswer.parse(read.field);
  if (answer?.current == null || answer.earlier === null) return undefined;
  const { current, earlier } = answer;
  const since = instructionPaths.flatMap((key) => commitsSince(current[key]?.nodes, earlier[key]?.nodes?.[0]?.oid));
  const emails = since.flatMap(({ author }) => (author?.email ? [author.email] : []));
  return [...Map.groupBy(emails, (email) => email.toLowerCase()).values()].flatMap((same) => same.slice(0, 1));
}

const inFolder = (folder: string, name: string) => (folder === '' ? name : `${folder}/${name}`);

/** The authors of each skill's instruction commits since its earlier rating; a skill whose read GitHub refuses has none. */
async function itemAuthors(client: HttpClient, located: readonly Located[]): Promise<(string[] | undefined)[]> {
  const histories = await queryEachApart(client, located, {
    name: 'ItemAuthors',
    variables: {
      owner: 'String!',
      name: 'String!',
      current: 'String!',
      earlier: 'String!',
      skill: 'String!',
      scripts: 'String!',
    },
    field: (variable) => {
      const paths = (fields: string, depth: number) =>
        instructionPaths
          .map((key) => `${key}: history(first: ${depth}, path: ${variable(key)}) { nodes { ${fields} } }`)
          .join(' ');
      return `repository(owner: ${variable('owner')}, name: ${variable('name')}) { current: object(expression: ${variable('current')}) { ... on Commit { ${paths('oid author { email }', historyDepth)} } } earlier: object(expression: ${variable('earlier')}) { ... on Commit { ${paths('oid', 1)} } } }`;
    },
    values: ({ location, current, commit }) => ({
      owner: location.owner,
      name: location.repo,
      current,
      earlier: commit,
      skill: inFolder(location.path, 'SKILL.md'),
      scripts: inFolder(location.path, 'scripts'),
    }),
    fragments: '',
    batchSize: 25,
  });
  return histories.map(authorsSince);
}

/**
 * The number of authors of the commits since the earlier rating that touched each item, by item, who have no commit
 * at the earlier rated commit; an item whose authors GitHub does not all answer for has none.
 */
async function newAuthors(client: HttpClient, changed: readonly Earlier[]): Promise<(number | undefined)[]> {
  const located = changed.map(({ record, current, commit }) => ({ location: record.location, current, commit }));
  const emails = await itemAuthors(client, located);
  const asked = located.flatMap(({ location, commit }, index) =>
    (emails[index] ?? []).map((email) => ({ location, commit, index, email })),
  );
  const authored = await queryEachApart(client, asked, {
    name: 'EarlierAuthors',
    variables: { owner: 'String!', name: 'String!', earlier: 'String!', email: 'String!' },
    field: (variable) =>
      `repository(owner: ${variable('owner')}, name: ${variable('name')}) { object(expression: ${variable('earlier')}) { ... on Commit { history(first: 1, author: { emails: [${variable('email')}] }) { nodes { oid } } } } }`,
    values: ({ location, commit, email }) => ({ owner: location.owner, name: location.repo, earlier: commit, email }),
    fragments: '',
    batchSize: 50,
  });
  const counts: (number | undefined)[] = emails.map((found) => (found === undefined ? undefined : 0));
  for (const [position, { index }] of asked.entries()) {
    const read = authored[position];
    const nodes =
      read === undefined || 'error' in read ? undefined : authoredAnswer.parse(read.field)?.object?.history?.nodes;
    const count = counts[index];
    // An author whose earlier commits GitHub does not answer for leaves the item without a count.
    if (nodes == null || count === undefined) counts[index] = undefined;
    else if (nodes.length === 0) counts[index] = count + 1;
  }
  return counts;
}

/**
 * The instruction files of each skill at its earlier rated commit; none where its SKILL.md there cannot be read, or
 * where GitHub refuses the skill's read or answers it over the size cap.
 */
async function earlierInstructions(client: HttpClient, changed: readonly Earlier[]) {
  const answers = await queryEachApart(
    client,
    changed.map(({ record: { location }, commit }) => ({ location: { ...location, ref: commit }, file: 'SKILL.md' })),
    itemFilesQuery('skill'),
  );
  return answers.map((answer) => {
    if ('error' in answer) return undefined;
    const read = itemFile(answer.field);
    const text = read.file === 'too-large' ? undefined : read.file.text;
    return text === undefined ? undefined : [{ path: 'SKILL.md', text }].concat(read.scripts);
  });
}

/**
 * Adds to each record what changed since its earlier rating where its instruction lines, its authors or its
 * repository's owner changed, else keeps what the earlier rating found; a record without an earlier rated commit gets
 * nothing.
 */
export async function withRatingChanges(
  client: HttpClient,
  records: readonly ItemRecord[],
  { previous, renames }: { previous: DataFiles; renames: Renames },
): Promise<ItemRecord[]> {
  const ratings = earlierRatings(records, previous, renames);
  const changed = ratings.filter(textChanged);
  const [before, authors] = await Promise.all([earlierInstructions(client, changed), newAuthors(client, changed)]);
  const found = new Map<ItemRecord, Rating | undefined>();
  for (const earlier of ratings) {
    const index = changed.indexOf(earlier);
    const earlierFiles = before[index];
    if (index !== -1 && earlierFiles === undefined) {
      found.set(earlier.record, earlier.kept);
      continue;
    }
    const files = earlierFiles === undefined ? [] : instructionChanges(earlierFiles, earlier.record.instructions);
    const count = authors[index] ?? 0;
    const change = {
      ...(earlier.ownerChanged ? { ownerChanged: true as const } : {}),
      ...(count === 0 ? {} : { newAuthors: count }),
      ...(files.length === 0 ? {} : { files }),
    };
    found.set(earlier.record, Object.keys(change).length === 0 ? earlier.kept : { commit: earlier.commit, ...change });
  }
  return records.map((record) => {
    const rating = found.get(record);
    return rating === undefined ? record : { ...record, value: { ...record.value, sinceLastRating: rating } };
  });
}
