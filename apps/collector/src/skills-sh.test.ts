import { expect, it } from 'vitest';
import type { Located } from './candidate.ts';
import { locationId, locationLink } from './github-location.ts';
import { createHttpClient, RequestError } from './http-client.ts';
import { currentSkillsSh, matchSkillsSh, readSkillsSh, skillsShKey } from './skills-sh.ts';

/** Wraps an `initialSkills` array in a minimal Next.js RSC push script matching skills.sh HTML. */
function ssrPage(skills: readonly unknown[]): string {
  const payload = `53:["$","$L61",null,{"initialSkills":${JSON.stringify(skills)}}]`;
  return `<!doctype html><html><body><script>self.__next_f.push([1,${JSON.stringify(payload)}])</script></body></html>`;
}

function client(pages: Readonly<Record<string, string>>) {
  const clock = { now: () => 0, sleep: async () => undefined };
  return createHttpClient({
    fetch: async (input) => {
      const path = new URL(new Request(input).url).pathname;
      const body = pages[path];
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    },
    clock,
    headers: {},
    cap: 10,
    intervalMs: 0,
    maxRetries: 0,
    maxDelayMs: 0,
    maxTotalDelayMs: 0,
    timeoutMs: 1000,
    log: () => undefined,
  });
}

const samplePages = {
  '/': ssrPage([
    { source: 'vercel-labs/skills', skillId: 'find-skills', name: 'find-skills', installs: 4_000_000 },
    { source: 'open.feishu.cn', skillId: 'lark-doc', name: 'lark-doc', installs: 900_000 },
    { source: `example-org/${'_'.repeat(70)}`, skillId: 'too-long', name: 'too-long', installs: 500 },
  ]),
  '/trending': ssrPage([
    { source: 'acme/tools', skillId: 'deploy', name: 'deploy', installs: 12_000 },
    { source: 'vercel-labs/skills', skillId: 'find-skills', name: 'find-skills', installs: 9_000 },
  ]),
  '/hot': ssrPage([
    {
      source: 'superagent-ai/skills',
      skillId: 'ci-cd-security',
      name: 'ci-cd-security',
      installs: 42,
      installsYesterday: 1,
      change: 41,
    },
  ]),
};

it('reads All time, Trending and Hot, skips non-GitHub hosts, refuses overlong repo names and interleaves ranks', async () => {
  const lines: string[] = [];
  const board = await readSkillsSh(client(samplePages), (line) => lines.push(line), new AbortController().signal);
  expect({
    refused: board.refused,
    lines,
    repositories: board.repositories,
    ranks: [...board.ranks.entries()],
    soleSkillIds: [...board.soleSkillIds.entries()],
    hot: board.hot,
  }).toEqual({
    refused: 1,
    lines: ['skills.sh /: refused a skill: value too_big'],
    repositories: [
      { owner: 'vercel-labs', repo: 'skills' },
      { owner: 'acme', repo: 'tools' },
      { owner: 'superagent-ai', repo: 'skills' },
    ],
    ranks: [
      [skillsShKey({ owner: 'vercel-labs', repo: 'skills' }, 'find-skills'), 0],
      [skillsShKey({ owner: 'acme', repo: 'tools' }, 'deploy'), 1],
      [skillsShKey({ owner: 'superagent-ai', repo: 'skills' }, 'ci-cd-security'), 2],
    ],
    soleSkillIds: [
      ['gh.vercel-labs.skills', 'find-skills'],
      ['gh.acme.tools', 'deploy'],
      ['gh.superagent-ai.skills', 'ci-cd-security'],
    ],
    hot: [
      {
        repository: { owner: 'superagent-ai', repo: 'skills' },
        skillId: 'ci-cd-security',
        name: 'ci-cd-security',
        installs: 42,
        installsYesterday: 1,
        change: 41,
      },
    ],
  });
});

it('handles brackets and quotes inside skill names when scanning the embedded array', async () => {
  const board = await readSkillsSh(
    client({
      '/': ssrPage([{ source: 'acme/repo', skillId: 'a]b', name: 'a]"[b', installs: 10 }]),
      '/trending': ssrPage([]),
      '/hot': ssrPage([]),
    }),
    () => undefined,
    new AbortController().signal,
  );
  expect(board.allTime).toEqual([
    { repository: { owner: 'acme', repo: 'repo' }, skillId: 'a]b', name: 'a]"[b', installs: 10 },
  ]);
});

it('throws RequestError when initialSkills is absent from a page', async () => {
  const empty = '<html><body>nothing here</body></html>';
  await expect(
    readSkillsSh(
      client({ '/': empty, '/trending': empty, '/hot': empty }),
      () => undefined,
      new AbortController().signal,
    ),
  ).rejects.toThrow(RequestError);
});

function skillCandidate(owner: string, repo: string, path: string, name: string): Located {
  const location = { owner, repo, path, ref: 'HEAD' };
  return {
    kind: 'skill',
    id: locationId(location),
    name,
    links: { source: locationLink(location) },
    location,
    listedIn: [],
    provenance: ['github'],
  };
}

it('deduplicates mirrored skill folders by path priority, falls back to a sole root skill, and follows repo renames', async () => {
  const board = await readSkillsSh(
    client({
      '/': ssrPage([
        { source: 'old-org/mirror', skillId: 'alpha', name: 'alpha', installs: 100 },
        { source: 'acme/sole-repo', skillId: 'custom-name', name: 'custom-name', installs: 50 },
      ]),
      '/trending': ssrPage([]),
      '/hot': ssrPage([]),
    }),
    () => undefined,
    new AbortController().signal,
  );
  const renamed = currentSkillsSh(board, new Map([['gh.old-org.mirror', { owner: 'new-org', repo: 'mirror' }]]));
  const candidates = [
    skillCandidate('new-org', 'mirror', '.claude/skills/alpha', 'alpha'),
    skillCandidate('new-org', 'mirror', '.agents/skills/alpha', 'alpha'),
    skillCandidate('new-org', 'mirror', 'skills/alpha', 'alpha'),
    skillCandidate('acme', 'sole-repo', '', 'sole-repo'),
    skillCandidate('acme', 'other', 'skills/unlisted', 'unlisted'),
  ];
  const { matched, rankById } = matchSkillsSh(candidates, renamed);
  expect(matched.map(({ id }) => id)).toEqual(['gh.new-org.mirror.skills.alpha', 'gh.acme.sole-repo']);
  expect([...rankById.entries()]).toEqual([
    ['gh.new-org.mirror.skills.alpha', 0],
    ['gh.acme.sole-repo', 1],
  ]);
});
