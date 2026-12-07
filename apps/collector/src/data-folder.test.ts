import { mkdir, mkdtempDisposable, readdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { expect, it } from 'vitest';
import { readDataFolder, updateDataFolder, writeDataFolder } from './data-folder.ts';

/** A write that stops after part of the text, as on a full disk. */
async function cutWrite(path: string, text: string): Promise<void> {
  await writeFile(path, text.slice(0, 2));
  throw new Error('ENOSPC: no space left on device');
}

it('keeps the old file and leaves no temporary file when a write fails', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await writeFile(join(folder.path, 'index.json'), 'before');
  const write = writeDataFolder(folder.path, new Map([['index.json', 'after']]), cutWrite);
  await expect(write).rejects.toThrow('ENOSPC');
  expect(await readdir(folder.path)).toEqual(['index.json']);
  expect(await readFile(join(folder.path, 'index.json'), 'utf8')).toBe('before');
});

/** A write that leaves a non-empty folder at the temporary path, which the cleanup's `rm` without `recursive` refuses. */
async function blockedWrite(path: string): Promise<void> {
  await mkdir(join(path, 'inner'), { recursive: true });
  throw new Error('ENOSPC: no space left on device');
}

it('reports the write error when the cleanup of the temporary file fails too', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  const write = writeDataFolder(folder.path, new Map([['index.json', 'after']]), blockedWrite);
  await expect(write).rejects.toThrow('ENOSPC');
});

it('removes the temporary files of a stopped write when a publish writes', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await mkdir(join(folder.path, 'history'));
  await writeFile(join(folder.path, 'history', 'old.json.tmp'), 'cut');
  await updateDataFolder(folder.path, { files: new Map([['index.json', 'after']]), removed: [], dated: new Set() });
  expect((await readdir(folder.path, { recursive: true })).toSorted()).toEqual(['history', 'index.json']);
});

it('keeps the temporary files a symbolic link inside the data folder points to', async () => {
  await using outside = await mkdtempDisposable(join(tmpdir(), 'data-folder-outside-'));
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await writeFile(join(outside.path, 'other.tmp'), 'not data');
  await symlink(outside.path, join(folder.path, 'link'));
  await updateDataFolder(folder.path, { files: new Map([['index.json', 'after']]), removed: [], dated: new Set() });
  expect(await readdir(outside.path)).toEqual(['other.tmp']);
});

it('reads no file behind a symbolic link in the data folder', async () => {
  await using outside = await mkdtempDisposable(join(tmpdir(), 'data-folder-outside-'));
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await writeFile(join(outside.path, 'secret.json'), '{}');
  await writeFile(join(folder.path, 'index.json'), '{}');
  await symlink(join(outside.path, 'secret.json'), join(folder.path, 'stolen.json'));
  expect([...(await readDataFolder(folder.path)).keys()]).toEqual(['index.json']);
});

/** A write that holds every call until the test releases it, so the calls that run together can be seen. */
function heldWrites(folder: string) {
  const held: { path: string; release: () => void }[] = [];
  let waiting: { count: number; resolve: () => void } | undefined;
  async function write(path: string, text: string): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();
    held.push({ path: relative(folder, path), release: resolve });
    if (waiting !== undefined && held.length >= waiting.count) waiting.resolve();
    await promise;
    await writeFile(path, text);
  }
  /** Waits until `count` writes are held, then releases every held write and returns their paths. */
  async function release(count: number): Promise<string[]> {
    if (held.length < count) {
      const { promise, resolve } = Promise.withResolvers<void>();
      waiting = { count, resolve };
      await promise;
    }
    const stage = held.splice(0);
    for (const call of stage) call.release();
    return stage.map(({ path }) => path).toSorted();
  }
  return { write, release };
}

it('writes index.json and its slices after every other file, then departures.json, then meta.json', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  const files = new Map([
    ['meta.json', 'meta'],
    ['index.json', 'index'],
    ['departures.json', 'departures'],
    ['kinds/skill.json', 'slice'],
    ['records/skill/a.json', 'record'],
    ['history/skill/a.json', 'history'],
  ]);
  const writes = heldWrites(folder.path);
  const written = writeDataFolder(folder.path, files, writes.write);
  expect(await writes.release(2)).toEqual(['history/skill/a.json.tmp', 'records/skill/a.json.tmp']);
  expect(await writes.release(2)).toEqual(['index.json.tmp', 'kinds/skill.json.tmp']);
  expect(await writes.release(1)).toEqual(['departures.json.tmp']);
  expect(await writes.release(1)).toEqual(['meta.json.tmp']);
  await written;
});

it('keeps departures.json as it was when the removal of a file it dates fails', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await mkdir(join(folder.path, 'history'));
  await writeFile(join(folder.path, 'departures.json'), 'before');
  const update = updateDataFolder(folder.path, {
    files: new Map([['departures.json', 'after']]),
    removed: ['history/gone.json'],
    dated: new Set(['history/gone.json']),
  });
  await expect(update).rejects.toThrow(/ENOENT/);
  expect(await readFile(join(folder.path, 'departures.json'), 'utf8')).toBe('before');
});

/** A write that fails for the file of the given name, as on a full disk, and writes every other file. */
function failingWrite(name: string) {
  return async (path: string, text: string): Promise<void> => {
    if (path.endsWith(`${name}.tmp`)) throw new Error('ENOSPC: no space left on device');
    await writeFile(path, text);
  };
}

/**
 * A published folder whose index lists the record of `a`, which the next run drops, and whose departures.json dates the
 * history of `old`, which the next run removes.
 */
async function publishedFolder(folder: string): Promise<void> {
  await mkdir(join(folder, 'records', 'skill'), { recursive: true });
  await mkdir(join(folder, 'history', 'skill'), { recursive: true });
  await writeFile(join(folder, 'records', 'skill', 'a.json'), 'a');
  await writeFile(join(folder, 'history', 'skill', 'old.json'), 'old');
  await writeFile(join(folder, 'index.json'), 'index before');
  await writeFile(join(folder, 'departures.json'), 'departures before');
  await writeFile(join(folder, 'meta.json'), 'meta before');
}

/** The next run, which drops the record of `a`. */
const leavingA = {
  files: new Map([
    ['records/skill/b.json', 'b'],
    ['index.json', 'index after'],
    ['departures.json', 'departures after'],
    ['meta.json', 'meta after'],
  ]),
  removed: ['records/skill/a.json', 'history/skill/old.json'],
  dated: new Set(['history/skill/old.json']),
};

const text = (folder: string, path: string) => readFile(join(folder, ...path.split('/')), 'utf8');

it('keeps the records of the earlier index and its dated files when a record write fails', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await publishedFolder(folder.path);
  const update = updateDataFolder(folder.path, leavingA, failingWrite('b.json'));
  await expect(update).rejects.toThrow('ENOSPC');
  expect(await text(folder.path, 'index.json')).toBe('index before');
  expect(await text(folder.path, 'records/skill/a.json')).toBe('a');
  expect(await text(folder.path, 'history/skill/old.json')).toBe('old');
});

it('keeps the records of the earlier index, its dated files and departures.json when the index write fails', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await publishedFolder(folder.path);
  const update = updateDataFolder(folder.path, leavingA, failingWrite('index.json'));
  await expect(update).rejects.toThrow('ENOSPC');
  expect(await text(folder.path, 'records/skill/a.json')).toBe('a');
  expect(await text(folder.path, 'history/skill/old.json')).toBe('old');
  expect(await text(folder.path, 'departures.json')).toBe('departures before');
});

it('keeps the records that left the index until departures.json is written', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await publishedFolder(folder.path);
  const update = updateDataFolder(folder.path, leavingA, failingWrite('departures.json'));
  await expect(update).rejects.toThrow('ENOSPC');
  expect(await text(folder.path, 'index.json')).toBe('index after');
  expect(await text(folder.path, 'records/skill/a.json')).toBe('a');
});

it('keeps meta.json and the records that left the index when a removal after the index fails', async () => {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await publishedFolder(folder.path);
  const update = updateDataFolder(folder.path, {
    ...leavingA,
    removed: ['records/skill/a.json', 'history/skill/gone.json'],
  });
  await expect(update).rejects.toThrow(/ENOENT/);
  expect(await text(folder.path, 'index.json')).toBe('index after');
  expect(await text(folder.path, 'departures.json')).toBe('departures after');
  expect(await text(folder.path, 'records/skill/a.json')).toBe('a');
  expect(await text(folder.path, 'meta.json')).toBe('meta before');
});

it('refuses to write through a linked folder and writes no file', async () => {
  await using outside = await mkdtempDisposable(join(tmpdir(), 'data-folder-outside-'));
  await using folder = await mkdtempDisposable(join(tmpdir(), 'data-folder-'));
  await symlink(outside.path, join(folder.path, 'records'));
  const files = new Map([
    ['index.json', 'index'],
    ['records/skill/a.json', 'record'],
  ]);
  const update = updateDataFolder(folder.path, { files, removed: [], dated: new Set() });
  await expect(update).rejects.toThrow('records/skill/a.json');
  expect(await readdir(outside.path)).toEqual([]);
  expect(await readdir(folder.path)).toEqual(['records']);
});
