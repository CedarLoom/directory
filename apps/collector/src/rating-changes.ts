import { mcpServerRecord, pluginRecord, skillRecord } from '@directory/contracts';
import { z } from 'zod';
import type { DataFiles } from './data-files.ts';
import { type ItemAnswer, queryEachApart } from './github-graphql.ts';
import type { HttpClient } from './http-client.ts';
import { instructionChanges } from './instruction-changes.ts';
import { readItemFiles } from './item-files.ts';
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
        ownerChanged: names.some((name) => ownerOf(name) !== ownerOf(record.repository)),
      },
    ];
  });
}

const textChanged = ({ record, hash }: Earlier) =>
  hash !== undefined && 'instructionHash' in record.value && record.value.instructionHash !== hash;

const historyAnswer = z
  .object({
    current: z
      .object({
        history: z.object({
          nodes: z.array(z.object({ oid: z.string(), author: z.object({ email: z.string().nullable() }).nullable() })),
        }),
      })
      .nullable(),
    earlier: z.object({ history: z.object({ nodes: z.array(z.object({ oid: z.string() })) }) }).nullable(),
  })
  .nullable();

const authoredAnswer = z
  .object({ object: z.object({ history: z.object({ nodes: z.array(z.unknown()) }) }).nullable() })
  .nullable();

// shortcut: reads the last 50 commits that touched the item; an item with more since its earlier rating counts their authors only.
const historyDepth = 50;

interface Located {
  location: ItemRecord['location'];
  current: string;
  commit: string;
}

/** The lowercase emails of the authors of the commits after the item's last commit at the earlier rated commit. */
function authorsSince(read: ItemAnswer | undefined): string[] | undefined {
  if (read === undefined || 'error' in read) return undefined;
  const answer = historyAnswer.parse(read.field);
  if (answer?.current == null) return undefined;
  const last = answer.earlier?.history.nodes[0]?.oid;
  const nodes = answer.current.history.nodes;
  const at = nodes.findIndex(({ oid }) => oid === last);
  const since = at === -1 ? nodes : nodes.slice(0, at);
  return [...new Set(since.flatMap(({ author }) => (author?.email ? [author.email.toLowerCase()] : [])))];
}

/** The authors of each item's commits since its earlier rating; an item whose read GitHub refuses has none. */
async function itemAuthors(client: HttpClient, located: readonly Located[]): Promise<(string[] | undefined)[]> {
  const histories = await queryEachApart(client, located, {
    name: 'ItemAuthors',
    variables: { owner: 'String!', name: 'String!', current: 'String!', earlier: 'String!', path: 'String' },
    field: (variable) =>
      `repository(owner: ${variable('owner')}, name: ${variable('name')}) { current: object(expression: ${variable('current')}) { ... on Commit { history(first: ${historyDepth}, path: ${variable('path')}) { nodes { oid author { email } } } } } earlier: object(expression: ${variable('earlier')}) { ... on Commit { history(first: 1, path: ${variable('path')}) { nodes { oid } } } } }`,
    values: ({ location, current, commit }) => ({
      owner: location.owner,
      name: location.repo,
      current,
      earlier: commit,
      path: location.path === '' ? null : location.path,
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
      read === undefined || 'error' in read ? undefined : authoredAnswer.parse(read.field)?.object?.history.nodes;
    const count = counts[index];
    // An author whose earlier commits GitHub does not answer for leaves the item without a count.
    if (nodes === undefined || count === undefined) counts[index] = undefined;
    else if (nodes.length === 0) counts[index] = count + 1;
  }
  return counts;
}

/** The instruction files of each skill at its earlier rated commit; a file that commit does not hold reads as empty. */
async function earlierInstructions(client: HttpClient, changed: readonly Earlier[]) {
  const reads = await readItemFiles(
    client,
    changed.map(({ record: { location }, commit }) => ({ location: { ...location, ref: commit }, file: 'SKILL.md' })),
    'skill',
  );
  return reads.map((read) => {
    const text = read.file === 'too-large' ? undefined : read.file.text;
    return text === undefined ? [] : [{ path: 'SKILL.md', text }].concat(read.scripts);
  });
}

/**
 * Adds to each record what changed since its earlier rating where its instruction text or its repository's owner
 * changed, else keeps what the earlier rating found; a record without an earlier rated commit gets nothing.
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
    if (index === -1 && !earlier.ownerChanged) {
      found.set(earlier.record, earlier.kept);
      continue;
    }
    const files = index === -1 ? [] : instructionChanges(before[index] ?? [], earlier.record.instructions);
    const count = authors[index];
    found.set(earlier.record, {
      commit: earlier.commit,
      ...(earlier.ownerChanged ? { ownerChanged: true as const } : {}),
      ...(count === undefined || count === 0 ? {} : { newAuthors: count }),
      ...(files.length === 0 ? {} : { files }),
    });
  }
  return records.map((record) => {
    const rating = found.get(record);
    return rating === undefined ? record : { ...record, value: { ...record.value, sinceLastRating: rating } };
  });
}
