import { z } from 'zod';
import { queryEachApart } from './github-graphql.ts';
import type { HttpClient } from './http-client.ts';
import type { ItemRecord } from './records.ts';

const answer = z
  .object({
    object: z
      .object({ history: z.object({ nodes: z.array(z.object({ committedDate: z.iso.datetime() })) }).optional() })
      .nullable(),
  })
  .nullable();

/**
 * Adds to each record the date of the last commit at its ref that touched its folder or file, 50 items to a query; an
 * item whose repository, ref or path GitHub does not find, or whose read GitHub refuses alone, keeps none; a refusal of
 * every item of a batch alone ends the run.
 */
export async function withLastCommits(client: HttpClient, records: readonly ItemRecord[]): Promise<ItemRecord[]> {
  const answers = await queryEachApart(client, records, {
    name: 'LastCommits',
    variables: { owner: 'String!', name: 'String!', ref: 'String!', path: 'String' },
    field: (variable) =>
      `repository(owner: ${variable('owner')}, name: ${variable('name')}) { object(expression: ${variable('ref')}) { ... on Commit { history(first: 1, path: ${variable('path')}) { nodes { committedDate } } } } }`,
    // GitHub refuses an empty path; no path reads the history of the whole repository.
    values: ({ location }) => ({
      owner: location.owner,
      name: location.repo,
      ref: location.ref,
      path: location.path === '' ? null : location.path,
    }),
    fragments: '',
    batchSize: 50,
  });
  return records.map((record, index) => {
    const read = answers[index];
    // An optional display field: a refused read leaves it out rather than ending the run.
    const committed =
      read === undefined || 'error' in read
        ? undefined
        : answer.parse(read.field)?.object?.history?.nodes[0]?.committedDate;
    return committed === undefined
      ? record
      : { ...record, value: { ...record.value, itemLastCommit: committed.slice(0, 10) } };
  });
}
