import { expect, it } from 'vitest';
import type { HttpClient } from './http-client.ts';
import { directoryPaths, filePaths, inspectLocations } from './repository-tree.ts';

// GitHub answers null for each layout path a location lacks.
const missing = Object.fromEntries(Object.keys({ ...directoryPaths, ...filePaths }).map((key) => [key, null]));

/** A client whose one location holds an empty root and a file of `key` that GitHub cut. */
const cutting = (key: string): HttpClient => ({
  requests: 0,
  getText: () => Promise.reject(new Error('not used')),
  postText: async () =>
    JSON.stringify({
      data: { a0: { ...missing, root: { entries: [] }, [key]: { text: '{', isTruncated: true } } },
    }),
});

const location = { owner: 'example-org', repo: 'tools', path: '', ref: 'HEAD' };
const inspect = async (key: string) => (await inspectLocations(cutting(key), [location]))[0];

it('reads a location past a cut manifest of another agent and refuses one with a cut Claude Code manifest', async () => {
  expect(await Promise.all(['portableManifest', 'codexManifest', 'manifest'].map(inspect))).toEqual([
    { directories: { root: [] }, files: {} },
    { directories: { root: [] }, files: {} },
    'too-large',
  ]);
});
