import { spawnSync } from 'node:child_process';
import { mkdtempDisposable, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const index = fileURLToPath(new URL('index.ts', import.meta.url));
const key = 'test-key-for-the-exclusion-hashes-only';

// Only the given variables, so a key set in the shell running the tests never reaches the command; a file of its own,
// so the entries of curation/exclusions.json never decide the outcome.
async function addExclusion(
  values: string | string[],
  env: Record<string, string>,
  exclusions: object = { schemaVersion: 2, hashes: [] },
) {
  await using folder = await mkdtempDisposable(join(tmpdir(), 'add-exclusion-'));
  const file = join(folder.path, 'exclusions.json');
  const text = JSON.stringify(exclusions);
  await writeFile(file, text);
  const run = spawnSync(process.execPath, [index, 'add-exclusion', ...[values].flat(), '--exclusions', file], {
    env,
    encoding: 'utf8',
  });
  const written = await readFile(file, 'utf8');
  return { ...run, written: written === text ? undefined : JSON.parse(written) };
}

it('writes the hashes the collector matches for an id and a name word, with the keyCheck', async () => {
  const { status, stdout, written } = await addExclusion(['gh.example-org.lint', 'name:lint'], {
    EXCLUSIONS_KEY: key,
  });
  expect([status, stdout]).toEqual([0, '']);
  // The keyed hashes of `exclusions`, gh.example-org.lint and name:lint that exclusions.test.ts excludes items with.
  expect(written).toEqual({
    schemaVersion: 3,
    keyCheck: '6dff3e273c8ce957d236e4400efe3ce0cc9cd9b4fe5ee08f2c9c59c950407f63',
    hashes: [
      '4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537',
      '8170a317daaa4e5a9d27a9414f9be020fc8d92cebb0f165270c6d6ec826aeeae',
    ],
  });
});

it.each([
  ['a trailing newline', 'gh.example-org.lint\n'],
  ['a URL', 'https://github.com/example-org/lint'],
  ['an empty value', ''],
  ['a name word with a capital', 'name:Lint'],
])('refuses %s as the value', async (_, id) => {
  const { status, written, stderr } = await addExclusion(id, { EXCLUSIONS_KEY: key });
  expect([status, written]).toEqual([64, undefined]);
  expect(stderr).toMatch(/not an item id/);
});

it('refuses to hash without a key and writes nothing', async () => {
  const { status, written, stderr } = await addExclusion('gh.example-org.lint', {});
  expect([status, written]).toEqual([64, undefined]);
  expect(stderr).toMatch(/EXCLUSIONS_KEY/);
});

it('refuses a key other than the one of the entries in the file', async () => {
  // The keyCheck and the hash of gh.example-org.lint under the test key.
  const exclusions = {
    schemaVersion: 2,
    keyCheck: '6dff3e273c8ce957d236e4400efe3ce0cc9cd9b4fe5ee08f2c9c59c950407f63',
    hashes: ['4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537'],
  };
  const { status, written, stderr } = await addExclusion(
    'gh.example-org.other',
    { EXCLUSIONS_KEY: 'another-test-key-for-the-exclusion-hashes' },
    exclusions,
  );
  expect([status, written]).toEqual([64, undefined]);
  expect(stderr).toMatch(/does not match the keyCheck/);
});

it('exits 65 on a v3 exclusions file with entries and no keyCheck before checking the key', async () => {
  const exclusions = {
    schemaVersion: 3,
    hashes: ['4fb16c1b2387b692ab7bebd3a47d064be2650b071892da87ebd36b423bbf6537'],
  };
  const { status, written, stderr } = await addExclusion('gh.example-org.other', {}, exclusions);
  expect([status, written]).toEqual([65, undefined]);
  expect(stderr).toMatch(/keyCheck/);
});

it('refuses a SUMMARY_MODEL that names no Claude model', () => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [index, 'collect', '--dry-run'], {
    env: { GITHUB_TOKEN: 'test-token', SUMMARY_MODEL: 'gpt-5' },
    encoding: 'utf8',
  });
  expect(status).toBe(64);
  expect(stdout).toBe('');
  expect(stderr).toMatch(/must name a claude- model/);
});

it('names --summaries-from in the help of collect', () => {
  const { status, stdout } = spawnSync(process.execPath, [index, 'collect', '--help'], { encoding: 'utf8' });
  expect(status).toBe(0);
  expect(stdout).toMatch(/--summaries-from <folder>/);
});
