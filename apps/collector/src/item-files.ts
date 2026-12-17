import type { FolderEntry } from '@directory/scoring';
import { z } from 'zod';
import { type AliasedQuery, queryEach, queryEachApart } from './github-graphql.ts';
import type { GitHubLocation } from './github-location.ts';
import type { HttpClient, RequestError } from './http-client.ts';
import { detectedLicenseFileNames, licenseFileNames } from './license-class.ts';
import { blob, expression, type FileRead, fileRead } from './repository-tree.ts';
import type { SkillFile } from './skill-safety.ts';

const subdirectory = z.object({
  entries: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        object: z.object({ entries: z.array(z.object({ name: z.string(), type: z.string() })).optional() }).nullable(),
      }),
    )
    .optional(),
});
const scriptFolder = z.object({
  entries: z.array(z.object({ name: z.string(), type: z.string(), object: blob.nullable().optional() })).optional(),
});
const answer = z
  .object({ file: blob, directory: subdirectory.nullable().optional(), scripts: scriptFolder.nullable().optional() })
  .nullable();

/** Files a skill bundles beside SKILL.md, by folder. */
export interface SkillFolders {
  scripts: number;
  references: number;
  assets: number;
}

export interface ItemFile {
  file: FileRead;
  folders: SkillFolders;
  /** The location's files and folders and those of each folder in it. */
  entries: FolderEntry[];
  /** The texts of the files in the location's scripts folder; a binary file or one over the size cap is left out. */
  scripts: SkillFile[];
  /** The location holds an evals, tests or test folder. */
  tests: boolean;
  /** The names of the location's license files. */
  licenseFiles: string[];
  /** The names of the location's files that GitHub's license detection reads at a repository root. */
  detectedLicenseFiles: string[];
}

const testFolders: ReadonlySet<string> = new Set(['evals', 'tests', 'test']);

/** Whether a folder's entries hold an evals, tests or test folder. */
export const holdsTests = (entries: readonly { name: string; type: string }[]) =>
  entries.some(({ name, type }) => type === 'tree' && testFolders.has(name));

function folders(directory: z.infer<typeof subdirectory> | null | undefined): SkillFolders {
  const count = (name: string) =>
    directory?.entries
      ?.find((entry) => entry.name === name && entry.type === 'tree')
      ?.object?.entries?.filter((entry) => entry.type === 'blob').length ?? 0;
  return { scripts: count('scripts'), references: count('references'), assets: count('assets') };
}

function folderEntries(directory: z.infer<typeof subdirectory> | null | undefined): FolderEntry[] {
  return (directory?.entries ?? []).flatMap(({ name, type, object }) =>
    [{ path: name, type }].concat(
      (object?.entries ?? []).map((entry) => ({ path: `${name}/${entry.name}`, type: entry.type })),
    ),
  );
}

function scriptTexts(folder: z.infer<typeof scriptFolder> | null | undefined): SkillFile[] {
  return (folder?.entries ?? []).flatMap(({ name, type, object }) => {
    if (type !== 'blob') return [];
    // shortcut: a script over the size cap goes unchecked, so padding hides it; flag such a script if the live runs show them.
    const read = fileRead(object ?? undefined);
    return read === 'too-large' || read.text === undefined ? [] : [{ path: `scripts/${name}`, text: read.text }];
  });
}

/**
 * The query that reads one file of each location, such as a skill's SKILL.md or a README, 25 to a query.
 * With `folders` it also lists the location's files and folders two levels deep, counts the files in its scripts,
 * references and assets folders and looks for tests;
 * with `skill` it also reads the files of the scripts folder.
 */
export function itemFilesQuery(
  reads: 'file' | 'folders' | 'skill',
): AliasedQuery<{ location: GitHubLocation; file: string }> {
  const withFolders = reads !== 'file';
  const withScripts = reads === 'skill';
  const folderField = (variable: (name: string) => string) =>
    withFolders
      ? `directory: object(expression: ${variable('directory')}) { ... on Tree { entries { name type object { ... on Tree { entries { name type } } } } } }`
      : '';
  const scriptsField = (variable: (name: string) => string) =>
    withScripts
      ? `scripts: object(expression: ${variable('scripts')}) { ... on Tree { entries { name type object { ... on Blob { text isTruncated } } } } }`
      : '';
  return {
    name: withFolders ? 'SkillFiles' : 'ItemFiles',
    variables: {
      owner: 'String!',
      name: 'String!',
      file: 'String!',
      ...(withFolders ? { directory: 'String!' } : {}),
      ...(withScripts ? { scripts: 'String!' } : {}),
    },
    field: (variable) =>
      `repository(owner: ${variable('owner')}, name: ${variable('name')}) { file: object(expression: ${variable('file')}) { ... on Blob { text isTruncated } } ${folderField(variable)} ${scriptsField(variable)} }`,
    values: ({ location, file }) => ({
      owner: location.owner,
      name: location.repo,
      file: expression(location, file),
      ...(withFolders ? { directory: expression(location, '') } : {}),
      ...(withScripts ? { scripts: expression(location, 'scripts') } : {}),
    }),
    fragments: '',
    batchSize: 25,
  };
}

/** The files of one location from its answer to `itemFilesQuery`. */
export function itemFile(raw: unknown): ItemFile {
  const read = answer.parse(raw);
  const entries = read?.directory?.entries;
  const tests = holdsTests(entries ?? []);
  return {
    file: fileRead(read?.file),
    folders: folders(read?.directory),
    entries: folderEntries(read?.directory),
    scripts: scriptTexts(read?.scripts),
    tests,
    licenseFiles: licenseFileNames(entries),
    detectedLicenseFiles: detectedLicenseFileNames(entries),
  };
}

/** Reads the files of each location as `itemFilesQuery` names them. */
export async function readItemFiles(
  client: HttpClient,
  targets: readonly { location: GitHubLocation; file: string }[],
  reads: 'file' | 'folders',
): Promise<ItemFile[]> {
  return (await queryEach(client, targets, itemFilesQuery(reads))).map(itemFile);
}

/**
 * Reads each skill's SKILL.md, folders and scripts as `itemFilesQuery('skill')` names them; a skill whose own read fails,
 * as with scripts whose answer passes the body cap, gives its error, and the other skills of its batch are read.
 */
export async function readSkillFiles(
  client: HttpClient,
  targets: readonly { location: GitHubLocation; file: string }[],
): Promise<(ItemFile | RequestError)[]> {
  return (await queryEachApart(client, targets, itemFilesQuery('skill'))).map((read) =>
    'error' in read ? read.error : itemFile(read.field),
  );
}
