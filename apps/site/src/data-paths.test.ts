import { expect, it } from 'vitest';
import { dataFilesAt, fetchData } from './data-paths.ts';

const served: Record<string, unknown> = {
  '/directory/data/v1/records/skill/gh.acme.tools.lint.json': { id: 'record' },
  '/directory/data/v1/history/plugin/gh.acme.tools.json': { id: 'history' },
  '/directory/data/v1/popularity/gh.acme.tools.json': { id: 'stars' },
  '/directory/data/site/items/skill/gh.acme.tools.lint.json': { plugin: 'gh.acme.tools' },
  '/directory/data/v1/kinds/plugin.json': { id: 'plugins' },
};
const files = dataFilesAt(
  fetchData('/directory/', (url) =>
    Promise.resolve(
      url === '/directory/data/v1/records/skill/broken.json'
        ? new Response('', { status: 500 })
        : new Response(JSON.stringify(served[url] ?? null), { status: url in served ? 200 : 404 }),
    ),
  ),
);

it('reads each data file from its published address under the base', async () => {
  expect(
    await Promise.all([
      files.record('skill', 'gh.acme.tools.lint'),
      files.history('plugin', 'gh.acme.tools'),
      files.popularity('gh.acme.tools'),
      files.links('skill', 'gh.acme.tools.lint'),
      files.slice('plugin'),
    ]),
  ).toEqual([{ id: 'record' }, { id: 'history' }, { id: 'stars' }, { plugin: 'gh.acme.tools' }, { id: 'plugins' }]);
});

it('reads a file the site does not serve as missing and fails on any other failed answer', async () => {
  expect(await files.record('plugin', 'gh.acme.tools.lint')).toBeUndefined();
  await expect(files.record('skill', 'broken')).rejects.toThrow();
});
