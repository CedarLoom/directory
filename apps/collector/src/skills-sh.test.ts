import { expect, it } from 'vitest';
import type { Located } from './candidate.ts';
import { locationId, locationLink } from './github-location.ts';
import { createHttpClient, RequestError } from './http-client.ts';
import { currentSkillsSh, matchSkillsSh, readSkillInstalls, readSkillsSh, skillsShMetrics } from './skills-sh.ts';

/** Wraps an `initialSkills` array in a minimal Next.js RSC push script matching skills.sh HTML. */
function ssrPage(skills: readonly unknown[]): string {
  const payload = `53:["$","$L61",null,{"initialSkills":${JSON.stringify(skills)}}]`;
  return `<!doctype html><html><body><script>self.__next_f.push([1,${JSON.stringify(payload)}])</script></body></html>`;
}

/** Answers each path with its page, or with its error status; any other path answers 404. */
function client(pages: Readonly<Record<string, string | number>>) {
  const clock = { now: () => 0, sleep: async () => undefined };
  return createHttpClient({
    fetch: async (input) => {
      const path = new URL(new Request(input).url).pathname;
      const body = pages[path] ?? 404;
      return typeof body === 'string' ? new Response(body) : new Response(null, { status: body });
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
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 4_000_000 },
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 1 },
    { source: 'open.feishu.cn', skillId: 'lark-doc', installs: 900_000 },
    { source: `example-org/${'_'.repeat(70)}`, skillId: 'too-long', installs: 500 },
    { source: 'acme/broken', skillId: '', installs: 10 },
    { source: 'acme/neg', skillId: 'neg', installs: -5 },
  ]),
  '/trending': ssrPage([
    { source: 'acme/tools', skillId: 'deploy', installs: 12_000 },
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 9_000 },
  ]),
  '/hot': ssrPage([
    { source: 'superagent-ai/skills', skillId: 'ci-cd-security', installs: 42, change: 41 },
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 9_000, change: 41 },
  ]),
};

it('reads All time, Trending and Hot, refuses malformed entries, keeps first occurrence per board and interleaves ranks', async () => {
  const lines: string[] = [];
  const board = await readSkillsSh(client(samplePages), (line) => lines.push(line), new AbortController().signal);
  expect({
    refused: board.refused,
    lines,
    repositories: board.repositories,
    ranks: [...board.ranks.entries()],
    metrics: [...board.metrics.entries()],
    soleSkillIds: [...board.soleSkillIds.entries()],
  }).toEqual({
    refused: 3,
    lines: [
      'skills.sh /: refused a skill: value too_big',
      'skills.sh /: refused a skill: skillId too_small',
      'skills.sh /: refused a skill: installs too_small',
    ],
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
    metrics: [
      ['gh.vercel-labs.skills/find-skills', { installs: 4_000_000, installs24h: 9_000, hotChange24h: 41, hotRank: 2 }],
      ['gh.acme.tools/deploy', { installs24h: 12_000 }],
      ['gh.superagent-ai.skills/ci-cd-security', { hotChange24h: 41, hotRank: 1 }],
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
      '/': ssrPage([{ source: 'acme/repo', skillId: 'a]b', name: 'a]"[b', installs: 10 }]),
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

it('deduplicates mirrored folders by path priority, falls back to sole root skills, follows renames and deduplicates metrics', async () => {
  const board = await readSkillsSh(
    client({
      '/': ssrPage([
        { source: 'old-org/mirror', skillId: 'alpha', installs: 100 },
        { source: 'acme/sole-repo', skillId: 'custom-name', installs: 50 },
      ]),
      '/trending': ssrPage([{ source: 'old-org/mirror', skillId: 'alpha', installs: 12 }]),
      '/hot': ssrPage([{ source: 'old-org/mirror', skillId: 'alpha', installs: 12, change: 8 }]),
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
  const metrics = skillsShMetrics(
    candidates.flatMap(({ kind, id, location }) => (kind === 'skill' ? [{ kind, id, location }] : [])),
    renamed,
  );
  expect({
    matched: matched.map(({ id }) => id),
    rankById: [...rankById.entries()],
    metrics: [...metrics.entries()],
  }).toEqual({
    matched: ['gh.new-org.mirror.skills.alpha', 'gh.acme.sole-repo'],
    rankById: [
      ['gh.new-org.mirror.skills.alpha', 0],
      ['gh.acme.sole-repo', 1],
    ],
    metrics: [
      ['gh.new-org.mirror.skills.alpha', { installs: 100, installs24h: 12, hotChange24h: 8, hotRank: 1 }],
      ['gh.acme.sole-repo', { installs: 50 }],
    ],
  });
});

function repositoryPage(path: string, rows: Readonly<Record<string, string>>): string {
  const links = Object.entries(rows).map(
    ([skillId, shown]) =>
      `<a class="group" href="${path}/${skillId}"><h3>${skillId}</h3><span class="font-mono">${shown}</span></a>`,
  );
  return `<!doctype html><main><a href="/">Skills</a>${links.join('')}</main>`;
}

function skillAt(id: string, repository: string, path = '', name = id) {
  const [owner = '', repo = ''] = repository.split('/');
  return { kind: 'skill', id, location: { owner, repo, path, ref: 'HEAD' }, value: { name } } as const;
}

it('reads the installs of each skill from the row of its name or folder on its repository page, and no count for a page it could not read', async () => {
  const lines: string[] = [];
  const installs = await readSkillInstalls(
    client({
      '/acme/a-multi': repositoryPage('/Acme/A-Multi', {
        Alpha: '986.4K',
        beta: '534',
        'named-delta': '2.5K',
        delta: '0',
      }),
      '/acme/a-root': repositoryPage('/acme/a-root', { 'other-name': '1.2M' }),
      '/acme/c-moved': '<!doctype html><main>Moved</main>',
      '/acme/d-later': repositoryPage('/acme/d-later', { 'd-later': '7' }),
      '/acme/e-down': 500,
      '/acme/f-unrequested': repositoryPage('/acme/f-unrequested', { 'f-unrequested': '9' }),
    }),
    [
      skillAt('alpha', 'Acme/A-Multi', 'skills/alpha'),
      skillAt('gamma', 'Acme/A-Multi', 'skills/gamma'),
      skillAt('delta', 'Acme/A-Multi', 'skills/delta', 'named-delta'),
      skillAt('root', 'acme/a-root'),
      skillAt('missing', 'acme/b-missing'),
      skillAt('moved', 'acme/c-moved'),
      skillAt('later', 'acme/d-later'),
      skillAt('down', 'acme/e-down'),
      skillAt('unrequested', 'acme/f-unrequested'),
    ],
    (line) => lines.push(line),
    new AbortController().signal,
  );
  expect({ installs: [...installs.entries()], lines }).toEqual({
    installs: [
      ['alpha', 986_400],
      ['gamma', 0],
      ['delta', 2_500],
      ['root', 1_200_000],
      ['missing', 0],
      ['later', 7],
    ],
    lines: ['skills.sh: 3 repository pages unread, the first: skills.sh /acme/c-moved: no skill rows'],
  });
});
