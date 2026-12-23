import { expect, it } from 'vitest';
import type { Located } from './candidate.ts';
import { locationId, locationLink } from './github-location.ts';
import { createHttpClient } from './http-client.ts';
import { boardInstalls, currentSkillsSh, matchSkillsSh, readSkillInstalls, readSkillsSh } from './skills-sh.ts';

/** The skills that fill a front page up to the least it lists, all of one repository. */
const filler = (length: number) =>
  Array.from({ length }, (_, index) => ({ source: 'acme/filler', skillId: `filler-${index}`, installs: 1 }));

/** Wraps an `initialSkills` array in a minimal Next.js RSC push script matching skills.sh HTML. */
function ssrPage(skills: readonly unknown[], filled = 480): string {
  const payload = `53:["$","$L61",null,{"initialSkills":${JSON.stringify([...skills, ...filler(filled)])}}]`;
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

it('reads the front page in board order, refuses malformed entries and keeps the first occurrence of a skill', async () => {
  const lines: string[] = [];
  const page = ssrPage([
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 4_000_000 },
    { source: 'vercel-labs/skills', skillId: 'find-skills', installs: 1 },
    { source: 'open.feishu.cn', skillId: 'lark-doc', installs: 900_000 },
    { source: `example-org/${'_'.repeat(70)}`, skillId: 'too-long', installs: 500 },
    { source: 'acme/broken', skillId: '', installs: 10 },
    { source: 'acme/neg', skillId: 'neg', installs: -5 },
    { source: 'acme/repo', skillId: 'a]b', name: 'a]"[b', installs: 10 },
  ]);
  const board = await readSkillsSh(client({ '/': page }), (line) => lines.push(line));
  expect({
    unread: board.unread,
    refused: board.refused,
    lines,
    repositories: board.repositories,
    ranks: [...board.ranks].slice(0, 3),
    installs: [...board.installs].slice(0, 3),
    soleSkillIds: [...board.soleSkillIds],
  }).toEqual({
    unread: undefined,
    refused: 3,
    lines: [
      'skills.sh /: refused a skill: value too_big',
      'skills.sh /: refused a skill: skillId too_small',
      'skills.sh /: refused a skill: installs too_small',
    ],
    repositories: [
      { owner: 'vercel-labs', repo: 'skills' },
      { owner: 'acme', repo: 'repo' },
      { owner: 'acme', repo: 'filler' },
    ],
    ranks: [
      ['gh.vercel-labs.skills/find-skills', 0],
      ['gh.acme.repo/a]b', 1],
      ['gh.acme.filler/filler-0', 2],
    ],
    installs: [
      ['gh.vercel-labs.skills/find-skills', 4_000_000],
      ['gh.acme.repo/a]b', 10],
      ['gh.acme.filler/filler-0', 1],
    ],
    soleSkillIds: [
      ['gh.vercel-labs.skills', 'find-skills'],
      ['gh.acme.repo', 'a]b'],
    ],
  });
});

it.each([
  ['a redirect', 307, 'GET skills.sh / answered 307'],
  ['a page without entries', '<html><body>nothing here</body></html>', 'skills.sh /: no initialSkills payload'],
  [
    'an invalid payload string',
    '<script>self.__next_f.push([1,"\\x3c"])</script>',
    'skills.sh /: invalid Next.js payload string',
  ],
  ['an empty board', ssrPage([], 0), 'skills.sh /: 0 GitHub skills, fewer than 480'],
  ['a board that shrank', ssrPage([], 479), 'skills.sh /: 479 GitHub skills, fewer than 480'],
])('leaves the board unread and says why for %s', async (_, page, unread) => {
  const lines: string[] = [];
  const board = await readSkillsSh(client({ '/': page }), (line) => lines.push(line));
  expect({ unread: board.unread, ranks: board.ranks.size, last: lines.at(-1) }).toEqual({
    unread,
    ranks: 0,
    last: `skills.sh: front page unread, the run keeps the last published figures: ${unread}`,
  });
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

it('deduplicates mirrored folders by path priority, falls back to sole root skills, follows renames and counts installs once', async () => {
  const board = await readSkillsSh(
    client({
      '/': ssrPage([
        { source: 'old-org/mirror', skillId: 'alpha', installs: 100 },
        { source: 'acme/sole-repo', skillId: 'custom-name', installs: 50 },
      ]),
    }),
    () => undefined,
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
  const installs = boardInstalls(
    candidates.flatMap(({ kind, id, location }) => (kind === 'skill' ? [{ kind, id, location }] : [])),
    renamed,
  );
  expect({
    matched: matched.map(({ id }) => id),
    rankById: [...rankById.entries()],
    installs: [...installs.entries()],
  }).toEqual({
    matched: ['gh.new-org.mirror.skills.alpha', 'gh.acme.sole-repo'],
    rankById: [
      ['gh.new-org.mirror.skills.alpha', 0],
      ['gh.acme.sole-repo', 1],
    ],
    installs: [
      ['gh.new-org.mirror.skills.alpha', 100],
      ['gh.acme.sole-repo', 50],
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
  const { installs, unreadPages } = await readSkillInstalls(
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
  expect({ installs: [...installs.entries()], unreadPages, lines }).toEqual({
    installs: [
      ['alpha', 986_400],
      ['gamma', 0],
      ['delta', 2_500],
      ['root', 1_200_000],
      ['missing', 0],
      ['later', 7],
    ],
    unreadPages: 3,
    lines: ['skills.sh: 3 repository pages unread, the first: skills.sh /acme/c-moved: no skill rows'],
  });
});
