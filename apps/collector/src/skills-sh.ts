import { count } from '@directory/contracts';
import { z } from 'zod';
import type { Located } from './candidate.ts';
import { byCodeUnits } from './code-unit-order.ts';
import { userAgent } from './github-contents.ts';
import type { Repository } from './github-contents.ts';
import { parseRepository, repositoryId } from './github-location.ts';
import { type HttpClient, RequestError } from './http-client.ts';
import { issueSummary } from './issue-summary.ts';
import { currentRepository, type Renames } from './repository-renames.ts';

/** Headers of every skills.sh request; the public HTML pages need no authorization. */
export const skillsShHeaders: Readonly<Record<string, string>> = { 'user-agent': userAgent };

const baseUrl = 'https://www.skills.sh';
// The public front page is ~1 MB of SSR HTML; 4 MB leaves room while stopping a runaway answer.
const maxPageBytes = 4 * 1024 * 1024;
// Inspecting 250 repositories takes 25 GraphQL queries and covers every GitHub repository across the three boards.
const maxRepositories = 250;

const boards = [
  { key: 'allTime', path: '/' },
  { key: 'trending', path: '/trending' },
  { key: 'hot', path: '/hot' },
] as const;

const rawEntry = z.object({
  source: z.string(),
  skillId: z.string().min(1),
  name: z.string().min(1),
  installs: count,
  installsYesterday: count.optional(),
  change: z.int().optional(),
});

const rawList = z.array(rawEntry);

interface SkillsShEntry {
  repository: Repository;
  skillId: string;
  name: string;
  installs: number;
  installsYesterday?: number;
  change?: number;
}

/** Parsed public leaderboards of skills.sh with their GitHub repositories and interleaved skill ranks. */
export interface SkillsShBoard {
  allTime: SkillsShEntry[];
  trending: SkillsShEntry[];
  hot: SkillsShEntry[];
  /** Unique GitHub repositories across the three boards, ordered by earliest interleaved skill rank. */
  repositories: Repository[];
  /** Earliest 0-based interleaved rank across All time, Trending and Hot, keyed by `<repo-id>/<skillId>`. */
  ranks: ReadonlyMap<string, number>;
  /** Repositories whose skills.sh listings hold a single skill, keyed by `<repo-id>` -> lowercase skillId. */
  soleSkillIds: ReadonlyMap<string, string>;
  refused: number;
}

/** Stable lookup key for a skill on skills.sh: `<repo-id>/<lowercase skillId>`. */
export function skillsShKey(repository: Repository, skillId: string): string {
  return `${repositoryId(repository)}/${skillId.toLowerCase()}`;
}

const nextChunkPattern = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
const initialSkillsKey = '"initialSkills":[';

/** Finds the end index (exclusive) of the JSON array starting at `open` (`[`), or -1 when unbalanced. */
function findArrayEnd(text: string, open: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = open; index < text.length; index += 1) {
    const ch = text[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  return -1;
}

/** Extracts the raw `initialSkills` JSON array embedded in a skills.sh SSR HTML page. */
function extractInitialSkills(html: string, label: string): unknown {
  const payload = [...html.matchAll(nextChunkPattern)]
    .map(([, chunk]) => (chunk === undefined ? '' : z.string().parse(JSON.parse(`"${chunk}"`))))
    .join('');
  const marker = payload.indexOf(initialSkillsKey);
  if (marker === -1) throw new RequestError(`${label}: no initialSkills payload`);
  const open = marker + initialSkillsKey.length - 1;
  const end = findArrayEnd(payload, open);
  if (end === -1) throw new RequestError(`${label}: truncated initialSkills array`);
  try {
    return JSON.parse(payload.slice(open, end));
  } catch (error) {
    throw new RequestError(`${label}: invalid initialSkills JSON`, { cause: error });
  }
}

const gitHubSlug = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

/** Converts valid GitHub entries of one board; non-GitHub hosts are skipped and overlong repo names are refused. */
function toGitHubEntries(
  raw: readonly z.infer<typeof rawEntry>[],
  label: string,
  log: (line: string) => void,
): { entries: SkillsShEntry[]; refused: number } {
  const entries: SkillsShEntry[] = [];
  let refused = 0;
  for (const item of raw) {
    const repository = gitHubSlug.test(item.source) ? parseRepository(item.source) : undefined;
    if (repository === undefined) continue;
    try {
      repositoryId(repository);
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error;
      refused += 1;
      log(`${label}: refused a skill: ${issueSummary(error, 'value')}`);
      continue;
    }
    entries.push({
      repository,
      skillId: item.skillId,
      name: item.name,
      installs: item.installs,
      ...(item.installsYesterday === undefined ? {} : { installsYesterday: item.installsYesterday }),
      ...(item.change === undefined ? {} : { change: item.change }),
    });
  }
  return { entries, refused };
}

/** Yields the entries of the three boards interleaved, row by row. */
function interleavedEntries(lists: readonly (readonly SkillsShEntry[])[]): SkillsShEntry[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const ordered: SkillsShEntry[] = [];
  for (let row = 0; row < longest; row += 1) {
    for (const list of lists) {
      const entry = list[row];
      if (entry !== undefined) ordered.push(entry);
    }
  }
  return ordered;
}

/** Interleaves the three boards so All time, Trending and Hot all advance together in each daily run. */
function indexBoards(lists: readonly (readonly SkillsShEntry[])[]) {
  const ranks = new Map<string, number>();
  const repositories = new Map<string, Repository>();
  const repoSkillIds = new Map<string, Set<string>>();
  for (const entry of interleavedEntries(lists)) {
    const repoId = repositoryId(entry.repository);
    if (!repositories.has(repoId) && repositories.size < maxRepositories) repositories.set(repoId, entry.repository);
    const skillLower = entry.skillId.toLowerCase();
    const ids = repoSkillIds.get(repoId) ?? new Set<string>();
    ids.add(skillLower);
    repoSkillIds.set(repoId, ids);
    const key = `${repoId}/${skillLower}`;
    if (!ranks.has(key)) ranks.set(key, ranks.size);
  }
  const soleSkillIds = new Map<string, string>();
  for (const [repoId, ids] of repoSkillIds) {
    const [only, ...rest] = ids;
    if (only !== undefined && rest.length === 0) soleSkillIds.set(repoId, only);
  }
  return { repositories: [...repositories.values()], ranks, soleSkillIds };
}

async function readBoard(
  client: HttpClient,
  path: string,
  log: (line: string) => void,
  signal: AbortSignal,
): Promise<{ entries: SkillsShEntry[]; refused: number }> {
  signal.throwIfAborted();
  const url = `${baseUrl}${path}`;
  const label = `skills.sh ${path}`;
  const html = await client.getText(url, { accept: 'text/html', maxBytes: maxPageBytes, label });
  const parsed = rawList.safeParse(extractInitialSkills(html, label));
  if (!parsed.success) throw new RequestError(`${label}: unexpected entries: ${issueSummary(parsed.error, 'value')}`);
  return toGitHubEntries(parsed.data, label, log);
}

/** Translates a skills.sh board to the current names of any repositories GitHub reported as renamed. */
export function currentSkillsSh(board: SkillsShBoard, renames: Renames): SkillsShBoard {
  if (renames.size === 0) return board;
  const rename = (entries: readonly SkillsShEntry[]): SkillsShEntry[] =>
    entries.map((entry) => ({ ...entry, repository: currentRepository(entry.repository, renames) }));
  const [allTime, trending, hot] = [rename(board.allTime), rename(board.trending), rename(board.hot)];
  return { allTime, trending, hot, ...indexBoards([allTime, trending, hot]), refused: board.refused };
}

/** Prefers standard `skills/`, then `.agents/skills/`, then `.claude/skills/`, so symlinked copies collapse to one item. */
function pathPriority(path: string): number {
  if (path.startsWith('skills/')) return 0;
  if (path.startsWith('.agents/skills/')) return 1;
  if (path.startsWith('.claude/skills/')) return 2;
  return 3;
}

/** Lookup key in `board.ranks` for a skill candidate, falling back to a sole root skill when the repo holds one skills.sh entry. */
function candidateKey({ location, name }: Located, board: SkillsShBoard): string | undefined {
  const direct = skillsShKey(location, name);
  if (board.ranks.has(direct)) return direct;
  if (location.path !== '') return undefined;
  const repoId = repositoryId(location);
  const soleId = board.soleSkillIds.get(repoId);
  return soleId === undefined ? undefined : `${repoId}/${soleId}`;
}

/**
 * Matches located skill candidates against `board`, keeping at most one canonical path per `(repository, skillId)` in
 * `pathPriority` then code-unit order, and returns the matched candidates and their interleaved board rank by id.
 */
export function matchSkillsSh(
  candidates: readonly Located[],
  board: SkillsShBoard,
): { matched: Located[]; rankById: Map<string, number> } {
  const best = new Map<string, { candidate: Located; rank: number }>();
  for (const candidate of candidates) {
    if (candidate.kind !== 'skill') continue;
    const key = candidateKey(candidate, board);
    const rank = key === undefined ? undefined : board.ranks.get(key);
    if (key === undefined || rank === undefined) continue;
    const seen = best.get(key);
    const better =
      seen === undefined ||
      pathPriority(candidate.location.path) < pathPriority(seen.candidate.location.path) ||
      (pathPriority(candidate.location.path) === pathPriority(seen.candidate.location.path) &&
        byCodeUnits(candidate.location.path, seen.candidate.location.path) < 0);
    if (better) best.set(key, { candidate, rank });
  }
  const entries = [...best.values()].toSorted((first, second) => first.rank - second.rank);
  return {
    matched: entries.map(({ candidate }) => candidate),
    rankById: new Map(entries.map(({ candidate, rank }) => [candidate.id, rank])),
  };
}

/** Reads the public All time, Trending and Hot pages of skills.sh through its own client, without any GitHub token. */
export async function readSkillsSh(
  client: HttpClient,
  log: (line: string) => void,
  signal: AbortSignal,
): Promise<SkillsShBoard> {
  const [allTime, trending, hot] = await Promise.all([
    readBoard(client, boards[0].path, log, signal),
    readBoard(client, boards[1].path, log, signal),
    readBoard(client, boards[2].path, log, signal),
  ]);
  const refused = allTime.refused + trending.refused + hot.refused;
  return {
    allTime: allTime.entries,
    trending: trending.entries,
    hot: hot.entries,
    ...indexBoards([allTime.entries, trending.entries, hot.entries]),
    refused,
  };
}
