import { expect, it } from 'vitest';
import { AnswerStatusError, createHttpClient } from './http-client.ts';
import { marketplaceAdapter } from './marketplace-adapter.ts';

/** Runs the adapter on one marketplace file of `example-org/market` and returns its result and log. */
async function read(plugins: unknown[]) {
  const file = JSON.stringify({ name: 'market', plugins });
  const client = { requests: 0, getText: async () => file, postText: async () => file };
  const lines: string[] = [];
  const adapter = marketplaceAdapter('community-marketplace', [{ owner: 'example-org', repo: 'market' }]);
  const result = await adapter.collect(client, (line) => lines.push(line));
  return { ...result, lines };
}

it('links a plugin only to the repository its id names', async () => {
  const result = await read([
    { name: 'spoof', source: { source: 'git-subdir', url: 'trusted/repo', path: 'p', ref: 'x/../../../../evil/repo' } },
    { name: 'dots', source: { source: 'github', repo: '../..' } },
  ]);
  expect(result).toEqual({
    refused: 1,
    lines: ['gh.example-org.market: refused plugins[0]: ref custom'],
    candidates: [
      {
        kind: 'marketplace',
        id: 'gh.example-org.market',
        name: 'market',
        links: { source: 'https://github.com/example-org/market' },
        listedIn: [],
        provenance: ['community-marketplace'],
        location: { owner: 'example-org', repo: 'market', path: '', ref: 'HEAD' },
        pluginCount: 2,
      },
      {
        kind: 'plugin',
        id: 'gh.example-org.market._.dots',
        name: 'dots',
        links: {},
        listedIn: ['gh.example-org.market'],
        provenance: ['community-marketplace'],
        installs: [
          { marketplace: 'gh.example-org.market', repository: 'example-org/market', name: 'market', plugin: 'dots' },
        ],
        source: { kind: 'github', pin: 'none' },
      },
    ],
  });
});

it('reads an entry of every source kind, an unknown kind included', async () => {
  const result = await read([
    { name: 'local', source: './local' },
    {
      name: 'gh',
      source: { source: 'github', repo: 'acme/gh', sha: 'b'.repeat(40) },
      category: 'development',
      homepage: 'https://example.test/gh',
    },
    { name: 'git', source: { source: 'url', url: 'https://gitlab.example/acme/git.git', ref: 'main' } },
    {
      name: 'git-commit',
      source: {
        source: 'url',
        url: 'https://gitlab.example/acme/git.git',
        ref: '9f2c4e1a7b3d5f8e0c6a2b4d1e3f5a7c9b0d2e4f',
      },
    },
    { name: 'sub', source: { source: 'git-subdir', url: 'acme/mono', path: 'sub' } },
    { name: 'pkg', source: { source: 'npm', package: 'pkg', version: '2.0.0' } },
    { name: 'zip', source: { source: 'archive', url: 'https://example.test/zip.tar.gz' } },
    { name: 'cmd', source: { source: 'command', command: 'install-it' } },
    { name: 'new', source: { source: 'future-kind', id: 'x' } },
  ]);
  expect({
    refused: result.refused,
    pluginCount: result.candidates[0]?.pluginCount,
    sources: result.candidates.slice(1).map(({ source }) => source),
  }).toEqual({
    refused: 0,
    pluginCount: 9,
    sources: [
      { kind: 'path', pin: 'marketplace-commit' },
      { kind: 'github', pin: 'sha' },
      { kind: 'url', pin: 'ref' },
      { kind: 'url', pin: 'sha' },
      { kind: 'git-subdir', pin: 'none' },
      { kind: 'npm', pin: 'version' },
      { kind: 'archive', pin: 'none' },
      { kind: 'command', pin: 'none' },
      { kind: 'other', pin: 'none' },
    ],
  });
});

it('reads a source that is the marketplace root, one skills path and a skill at the plugin folder', async () => {
  const result = await read([
    { name: 'root', source: '.' },
    { name: 'one-path', source: './kit', skills: './extra/lint' },
    { name: 'root-skill', source: './', skills: ['./'] },
  ]);
  expect(result.lines).toEqual([]);
  expect(result.candidates.slice(1).map(({ kind, id, location }) => [kind, id, location?.path])).toEqual([
    ['plugin', 'gh.example-org.market._.root', ''],
    ['plugin', 'gh.example-org.market.kit', 'kit'],
    ['skill', 'gh.example-org.market.kit.extra.lint', 'kit/extra/lint'],
    ['plugin', 'gh.example-org.market._.root-skill', ''],
  ]);
});

it('gives different ids to entries at different places', async () => {
  const result = await read([
    { name: 'plugins/lint', source: { source: 'npm', package: 'lint' } },
    { name: 'lint', source: './plugins/lint' },
    { name: 'kit-a', source: { source: 'github', repo: 'acme/tool.kit' } },
    { name: 'kit-b', source: { source: 'git-subdir', url: 'acme/tool', path: 'kit' } },
    { name: 'tool_kit', source: { source: 'github', repo: 'acme/tool_kit' } },
  ]);
  expect(result.candidates.map(({ name, id }) => [name, id])).toEqual([
    ['market', 'gh.example-org.market'],
    ['plugins/lint', 'gh.example-org.market._.plugins_2flint'],
    ['lint', 'gh.example-org.market.plugins.lint'],
    ['kit-a', 'gh.acme.tool_2ekit'],
    ['kit-b', 'gh.acme.tool.kit'],
    ['tool_kit', 'gh.acme.tool_5fkit'],
  ]);
});

/** A client whose every request is answered with an error `status`. */
const answer = (status: number) => async () => {
  throw new AnswerStatusError('GET answered', status);
};

it('leaves out a repository that is gone and fails on any other error', async () => {
  const lines: string[] = [];
  const gone = marketplaceAdapter('github', [{ owner: 'example-org', repo: 'gone' }]);
  const goneClient = { requests: 0, getText: answer(404), postText: answer(404) };
  expect(await gone.collect(goneClient, (line) => lines.push(line))).toEqual({ candidates: [], refused: 0 });
  expect(lines).toEqual(['example-org/gone: repository not found, left out']);

  // The repository answers, so the missing file is an error.
  const moved = {
    requests: 0,
    getText: async (url: string) => (url.endsWith('/gone') ? '{}' : answer(404)()),
    postText: answer(404),
  };
  await expect(gone.collect(moved, () => undefined)).rejects.toThrow('answered');
  const failing = { requests: 0, getText: answer(500), postText: answer(500) };
  await expect(gone.collect(failing, () => undefined)).rejects.toThrow('answered');
});

it('leaves out a gone repository without stopping the client, and fails on a missing file of one that exists', async () => {
  // Only `kept` and `next` answer; the file and the repository of `gone` are not found.
  const client = createHttpClient({
    fetch: async (input) => {
      const url = new Request(input).url;
      return new Response('{}', { status: url.endsWith('/kept') || url.endsWith('/next') ? 200 : 404 });
    },
    clock: { now: () => 0, sleep: async () => undefined },
    headers: {},
    cap: 10,
    intervalMs: 0,
    maxRetries: 0,
    maxDelayMs: 0,
    maxTotalDelayMs: 0,
    timeoutMs: 1000,
    log: () => undefined,
  });
  const collect = (repo: string) =>
    marketplaceAdapter('github', [{ owner: 'example-org', repo }]).collect(client, () => undefined);
  expect(await collect('gone')).toEqual({ candidates: [], refused: 0 });
  await expect(collect('kept')).rejects.toThrow('marketplace.json answered 404');
  expect(await client.getText('https://api.github.com/next', { accept: 'application/json', maxBytes: 10 })).toBe('{}');
});

it('reads the marketplace file at its own ref, locates the plugins at the default branch head and names no install command', async () => {
  const urls: string[] = [];
  const file = JSON.stringify({ name: 'market', plugins: [{ name: 'local', source: './plugins/local' }] });
  const client = {
    requests: 0,
    getText: async (url: string) => {
      urls.push(url);
      return file;
    },
    postText: async () => file,
  };
  const adapter = marketplaceAdapter('github', [{ owner: 'example-org', repo: 'market', marketplaceRef: 'stable' }]);
  const { candidates } = await adapter.collect(client, () => undefined);
  expect(urls).toEqual([
    'https://api.github.com/repos/example-org/market/contents/.claude-plugin/marketplace.json?ref=stable',
  ]);
  expect(candidates.map(({ location }) => location)).toEqual([
    { owner: 'example-org', repo: 'market', path: '', ref: 'HEAD' },
    { owner: 'example-org', repo: 'market', path: 'plugins/local', ref: 'HEAD' },
  ]);
  // `/plugin marketplace add example-org/market` reads the default branch, which has no marketplace file.
  expect(candidates.map((candidate) => 'installs' in candidate)).toEqual([false, false]);
});
