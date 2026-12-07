import { expect, it } from 'vitest';
import type { Located } from './candidate.ts';
import { locationId, locationLink } from './github-location.ts';
import { createHttpClient, RequestError } from './http-client.ts';
import { currentSkillsSh, matchSkillsSh, readSkillsSh } from './skills-sh.ts';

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
    { source: 'vercel-labs/skills', skillId: 'find-skills' },
    { source: 'open.feishu.cn', skillId: 'lark-doc' },
    { source: `example-org/${'_'.repeat(70)}`, skillId: 'too-long' },
    { source: 'acme/broken', skillId: '' },
  ]),
  '/trending': ssrPage([
    { source: 'acme/tools', skillId: 'deploy' },
    { source: 'vercel-labs/skills', skillId: 'find-skills' },
  ]),
  '/hot': ssrPage([{ source: 'superagent-ai/skills', skillId: 'ci-cd-security' }]),
};

it('reads All time, Trending and Hot, skips non-GitHub hosts, refuses malformed or overlong entries and interleaves ranks', async () => {
  const lines: string[] = [];
  const board = await readSkillsSh(client(samplePages), (line) => lines.push(line), new AbortController().signal);
  expect({
    refused: board.refused,
    lines,
    repositories: board.repositories,
    ranks: [...board.ranks.entries()],
    soleSkillIds: [...board.soleSkillIds.entries()],
  }).toEqual({
    refused: 2,
    lines: ['skills.sh /: refused a skill: value too_big', 'skills.sh /: refused a skill: skillId too_small'],
    repositories: [
      { owner: 'vercel-labs', repo: 'skills' },
      { owner: 'acme', repo: 'tools' },
      { owner: 'superagent-ai', repo: 'skills' },
    ],
    ranks: [
      ['gh.vercel-labs.skills/find-skills', 0],
      ['gh.acme.tools/deploy', 1],
      ['gh.superagent-ai.skills/ci-cd-security', 2],
    ],
    soleSkillIds: [
      ['gh.vercel-labs.skills', 'find-skills'],
      ['gh.acme.tools', 'deploy'],
      ['gh.superagent-ai.skills', 'ci-cd-security'],
    ],
  });
});

it('handles brackets and quotes inside skill values when scanning the embedded array', async () => {
  const board = await readSkillsSh(
    client({
      '/': ssrPage([{ source: 'acme/repo', skillId: 'a]b', name: 'a]"[b' }]),
      '/trending': ssrPage([]),
      '/hot': ssrPage([]),
    }),
    () => undefined,
    new AbortController().signal,
  );
  expect([...board.ranks.entries()]).toEqual([['gh.acme.repo/a]b', 0]]);
});

it('throws RequestError on missing initialSkills, invalid RSC chunk escape or all-malformed entries', async () => {
  const empty = '<html><body>nothing here</body></html>';
  const badChunk = `<html><body><script>self.__next_f.push([1,"\\x3c"])</script></body></html>`;
  const allBad = ssrPage([{ nope: true }]);
  const signal = new AbortController().signal;
  await Promise.all(
    [empty, badChunk, allBad].map((page) =>
      expect(
        readSkillsSh(client({ '/': page, '/trending': page, '/hot': page }), () => undefined, signal),
      ).rejects.toThrow(RequestError),
    ),
  );
});

it('stops reading further boards once the signal is aborted', async () => {
  const seen: string[] = [];
  const abort = new AbortController();
  const clock = { now: () => 0, sleep: async () => undefined };
  const tracking = createHttpClient({
    fetch: async (input) => {
      const path = new URL(new Request(input).url).pathname;
      seen.push(path);
      abort.abort();
      return new Response(ssrPage([]));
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
  await expect(readSkillsSh(tracking, () => undefined, abort.signal)).rejects.toThrow();
  expect(seen).toEqual(['/']);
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
        { source: 'old-org/mirror', skillId: 'alpha' },
        { source: 'acme/sole-repo', skillId: 'custom-name' },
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
