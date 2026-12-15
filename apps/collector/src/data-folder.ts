import type { Dirent } from 'node:fs';
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { isIndexSlice } from '@directory/contracts';
import type { DataFiles } from './data-files.ts';

/** Whether the error is a missing file or folder. */
export const missing = (error: unknown) => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/** One file of the data folder by relative path with `/` separators; undefined when it does not exist yet. */
export async function readDataFile(folder: string, path: string): Promise<string | undefined> {
  try {
    return await readFile(join(folder, ...path.split('/')), 'utf8');
  } catch (error) {
    if (missing(error)) return undefined;
    throw error;
  }
}

interface FolderEntry {
  readonly path: string;
  /** A regular file: neither a folder nor a symbolic link. */
  readonly file: boolean;
}

/**
 * Every entry under the folder, relative to it; a folder not yet created holds none. A symbolic link is listed but never
 * entered, so the walk never leaves the folder or names a file twice.
 */
async function listFolder(folder: string, under = ''): Promise<FolderEntry[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(join(folder, under), { withFileTypes: true });
  } catch (error) {
    if (under === '' && missing(error)) return [];
    throw error;
  }
  const listed = await Promise.all(
    entries.map(async (entry) => {
      const path = join(under, entry.name);
      const own = { path, file: entry.isFile() };
      return entry.isDirectory() ? [own].concat(await listFolder(folder, path)) : [own];
    }),
  );
  return listed.flat();
}

/**
 * The JSON files and the `LICENSE` of the data folder by relative path with `/` separators; a folder not yet created
 * holds none. Only regular files count, so a symbolic link is never read as data.
 */
export async function readDataFolder(folder: string): Promise<Map<string, string>> {
  const files = (await listFolder(folder))
    .filter(({ path, file }) => file && (path.endsWith('.json') || path === 'LICENSE'))
    .map(({ path }) => path);
  const texts = await Promise.all(files.map((path) => readFile(join(folder, path), 'utf8')));
  return new Map(files.map((path, index) => [path.split(sep).join('/'), texts[index] ?? '']));
}

/** Removes each file, by relative path with `/` separators, from the folder. */
async function removeDataFiles(folder: string, paths: readonly string[]): Promise<void> {
  await Promise.all(paths.map((path) => rm(join(folder, ...path.split('/')))));
}

/** The temporary files an earlier stopped write left, which no later step may stage; git's own folder is not touched. */
async function staleTemporaries(folder: string): Promise<string[]> {
  const entries = await listFolder(folder);
  return entries
    .filter(({ path }) => path.endsWith('.tmp') && !path.startsWith(`.git${sep}`))
    .map(({ path }) => path.split(sep).join('/'));
}

/** Creates the folder, by relative path, unless it exists; refuses it when it is a symbolic link. */
async function makeFolder(folder: string, path: string, files: readonly string[]): Promise<void> {
  const target = join(folder, ...path.split('/'));
  const stats = await lstat(target).catch((error: unknown) => {
    if (missing(error)) return undefined;
    throw error;
  });
  if (stats === undefined) await mkdir(target);
  else if (stats.isSymbolicLink()) {
    const file = files.find((name) => name.startsWith(`${path}/`));
    throw new Error(`refused to write ${file}: the folder ${path} is a symbolic link`);
  }
}

/** Creates the folders of the given depth and below on the paths of the files, parents first. */
async function makeLevels(folder: string, files: readonly string[], depth: number): Promise<void> {
  const deeper = files.map((path) => path.split('/')).filter((parts) => parts.length > depth);
  if (deeper.length === 0) return;
  const level = new Set(deeper.map((parts) => parts.slice(0, depth).join('/')));
  await Promise.all([...level].map((path) => makeFolder(folder, path, files)));
  await makeLevels(folder, files, depth + 1);
}

/**
 * Creates the data folder and each folder on the path of every file, refusing one inside it that is a symbolic link,
 * so no write goes through a linked folder; runs before the first write or removal.
 */
async function makeFolders(folder: string, files: readonly string[]): Promise<void> {
  // The data folder itself may be a link, as a temporary folder often is.
  await mkdir(folder, { recursive: true });
  await makeLevels(folder, files, 1);
}

/**
 * Writes the files of a publish and removes the files it drops, in an order that keeps the folder whole at every stop:
 * the index lists only files on disk, a file the earlier `departures.json` dates keeps its date until the new index
 * uses it or it is gone, a record that left the index stays until `departures.json` holds its ids, and `meta.json`
 * comes last.
 */
export async function updateDataFolder(
  folder: string,
  { files, removed, dated }: { files: DataFiles; removed: readonly string[]; dated: ReadonlySet<string> },
  write: (path: string, text: string) => Promise<void> = writeFile,
): Promise<void> {
  await makeFolders(folder, [...files.keys()]);
  await removeDataFiles(folder, await staleTemporaries(folder));
  const [data, index, departures, meta] = writeStages(files);
  await writeStage(folder, data, write);
  await writeStage(folder, index, write);
  // Neither index uses these files, and the earlier departures.json dates them until they are gone.
  await removeDataFiles(
    folder,
    removed.filter((path) => dated.has(path)),
  );
  await writeStage(folder, departures, write);
  const listed = removed.filter((path) => !dated.has(path));
  // A record goes last, as the slice or history of its item still on disk may need it.
  await removeDataFiles(
    folder,
    listed.filter((path) => !path.startsWith('records/')),
  );
  await removeDataFiles(
    folder,
    listed.filter((path) => path.startsWith('records/')),
  );
  await writeStage(folder, meta, write);
}

const listing = (path: string) => path === 'index.json' || isIndexSlice(path);
const last = new Set(['departures.json', 'meta.json']);

/**
 * The files in the four stages to write one after another: every other file, then `index.json` and its slices, then
 * `departures.json`, then `meta.json`. A stop never leaves a new index or slice listing a file not yet written, a new
 * `departures.json` that drops the date of a file before the new index uses it, nor the `meta.json` of the new run
 * beside the earlier index.
 */
function writeStages(files: DataFiles): [DataFiles, DataFiles, DataFiles, DataFiles] {
  const entries = [...files];
  const stage = (keep: (path: string) => boolean) => new Map(entries.filter(([path]) => keep(path)));
  return [
    stage((path) => !listing(path) && !last.has(path)),
    stage(listing),
    stage((path) => path === 'departures.json'),
    stage((path) => path === 'meta.json'),
  ];
}

/** Writes each file into the folder, never leaving a cut one on a stop or a failed write; a file not given stays as it is. */
export async function writeDataFolder(
  folder: string,
  files: DataFiles,
  write: (path: string, text: string) => Promise<void> = writeFile,
): Promise<void> {
  await makeFolders(folder, [...files.keys()]);
  const [data, index, departures, meta] = writeStages(files);
  await writeStage(folder, data, write);
  await writeStage(folder, index, write);
  await writeStage(folder, departures, write);
  await writeStage(folder, meta, write);
}

async function writeStage(
  folder: string,
  files: DataFiles,
  write: (path: string, text: string) => Promise<void>,
): Promise<void> {
  await Promise.all(
    [...files].map(async ([path, text]) => {
      const target = join(folder, ...path.split('/'));
      // Not a `.json` name, so a folder read never takes it for a data file.
      const temporary = `${target}.tmp`;
      try {
        await write(temporary, text);
        await rename(temporary, target);
      } catch (error) {
        // A failed cleanup must not replace the write error, the one to report.
        await rm(temporary, { force: true }).catch(() => undefined);
        throw error;
      }
    }),
  );
}
