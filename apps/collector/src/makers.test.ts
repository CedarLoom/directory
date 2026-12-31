import { expect, it } from 'vitest';
import { AnswerStatusError } from './http-client.ts';
import { makersAdapter } from './makers.ts';

const marketplaces: Record<string, unknown> = {
  'cedarloom/contents/.claude-plugin/marketplace.json?ref=stable': {
    name: 'cedarloom',
    plugins: [
      { name: 'cedarloom', source: './plugins/claude-code' },
      { name: 'cedarloom-skills', source: './plugins/cedarloom-skills' },
    ],
  },
  'career/contents/.claude-plugin/marketplace.json': {
    name: 'cedarloom-career',
    plugins: [{ name: 'cedarloom-career', source: './' }],
  },
  'vault/contents/.claude-plugin/marketplace.json': { name: 'cedarloom-knowledge', plugins: [] },
};

const mainFolders = ['plugins/cedarloom', 'plugins/cedarloom-skills', 'extensions/cswap', 'extensions/ponytail'];

/** Collects from a GitHub whose cedarloom repository holds only the given folders on its default branch. */
function collect(folders: readonly string[]) {
  const answers = new Map([
    ...Object.entries(marketplaces).map(([path, file]) => [path, JSON.stringify(file)] as const),
    ...folders.map((folder) => [`cedarloom/contents/${folder}?ref=HEAD`, '[]'] as const),
  ]);
  const getText = async (url: string) => {
    const text = answers.get(url.replace('https://api.github.com/repos/CedarLoom/', ''));
    if (text === undefined) throw new AnswerStatusError('GET answered', 404);
    return text;
  };
  return makersAdapter.collect({ requests: 0, getText, postText: async () => '' }, () => undefined);
}

it('lists the main plugin at its folder on main, career and both extensions of the cedarloom repository', async () => {
  const { candidates } = await collect(mainFolders);
  const items = candidates.filter(({ kind }) => kind !== 'marketplace');
  expect(items.map(({ kind, id, name, location }) => [kind, id, name, location?.path])).toEqual([
    ['plugin', 'gh.cedarloom.cedarloom.plugins.cedarloom', 'cedarloom', 'plugins/cedarloom'],
    ['plugin', 'gh.cedarloom.cedarloom.plugins.cedarloom-skills', 'cedarloom-skills', 'plugins/cedarloom-skills'],
    ['plugin', 'gh.cedarloom.career._.cedarloom-career', 'cedarloom-career', ''],
    ['plugin', 'gh.cedarloom.orca-cedarloom', 'orca-cedarloom', ''],
    ['plugin', 'gh.cedarloom.orca-cswap', 'orca-cswap', ''],
    ['plugin', 'gh.cedarloom.orca-ponytail', 'orca-ponytail', ''],
    ['extension', 'gh.cedarloom.cedarloom.extensions.cswap', 'cswap', 'extensions/cswap'],
    ['extension', 'gh.cedarloom.cedarloom.extensions.ponytail', 'ponytail', 'extensions/ponytail'],
  ]);
});

it.each([
  ['plugins/cedarloom', 'cedarloom'],
  ['extensions/ponytail', 'ponytail'],
])('fails on the folder %s missing from the default branch and names its entry %s', async (folder, name) => {
  await expect(collect(mainFolders.filter((one) => one !== folder))).rejects.toThrow(
    `the folder ${folder} of the makers' entry ${name} is not on the default branch`,
  );
});
