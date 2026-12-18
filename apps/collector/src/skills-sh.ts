import { count, githubRepository } from '@directory/contracts';
import { z } from 'zod';
import type { Located } from './candidate.ts';
import { byCodeUnits } from './code-unit-order.ts';
import { userAgent } from './github-contents.ts';
import type { Repository } from './github-contents.ts';
import { type GitHubLocation, parseRepository, repositoryId } from './github-location.ts';
import { AnswerStatusError, type HttpClient, RequestError } from './http-client.ts';
import { issueSummary } from './issue-summary.ts';
import type { ScoredRecord } from './records.ts';
import { currentRepository, type Renames } from './repository-renames.ts';

/** Headers of every skills.sh request; the public HTML pages need no authorization. */
export const skillsShHeaders: Readonly<Record<string, string>> = { 'user-agent': userAgent };

const baseUrl = 'https://www.skills.sh';
// The public front page is ~1 MB of SSR HTML; 4 MB leaves room while stopping a runaway answer.
const maxPageBytes = 4 * 1024 * 1024;
// Inspecting 250 repositories takes 25 GraphQL queries and covers every GitHub repository across the three boards.
const maxRepositories = 250;

const boardPaths = ['/', '/trending', '/hot'] as const;

const rawEntry = z.object({
  source: z.string(),
  skillId: z.string().min(1),
  installs: count,
  change: z.int().optional(),
});

interface SkillsShEntry {
  repository: Repository;
  skillId: string;
  installs: number;
  change?: number;
}

/** Public popularity figures from skills.sh for one skill; never counted in the Directory score. */
export interface SkillsShMetrics {
  installs?: number;
  installs24h?: number;
  hotChange24h?: number;
  hotRank?: number;
}

/** Parsed public leaderboards of skills.sh with their GitHub repositories, interleaved ranks and metrics. */
export interface SkillsShBoard {
  boards: readonly [SkillsShEntry[], SkillsShEntry[], SkillsShEntry[]];
  /** Unique GitHub repositories across the three boards, ordered by earliest interleaved skill rank. */
  repositories: Repository[];
  /** Earliest 0-based interleaved rank across All time, Trending and Hot, keyed by `<repo-id>/<skillId>`. */
  ranks: ReadonlyMap<string, number>;
  /** Repositories whose skills.sh listings hold a single skill, keyed by `<repo-id>` -> lowercase skillId. */
  soleSkillIds: ReadonlyMap<string, string>;
  /** Public popularity metrics per `<repo-id>/<lowercase skillId>`; first occurrence wins on each board. */
  metrics: ReadonlyMap<string, SkillsShMetrics>;
  refused: number;
}

/** Stable lookup key for a skill on skills.sh: `<repo-id>/<lowercase skillId>`. */
function skillsShKey(repository: Repository, skillId: string): string {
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

function decodeChunk(chunk: string, label: string): string {
  try {
    return z.string().parse(JSON.parse(`"${chunk}"`));
  } catch (error) {
    throw new RequestError(`${label}: invalid Next.js payload string`, { cause: error });
  }
}

/** Extracts the raw `initialSkills` JSON array embedded in a skills.sh SSR HTML page. */
function extractInitialSkills(html: string, label: string): unknown {
  const payload = [...html.matchAll(nextChunkPattern)]
    .map(([, chunk]) => (chunk === undefined ? '' : decodeChunk(chunk, label)))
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

/** Converts valid GitHub entries of one board; non-GitHub hosts are skipped and malformed or overlong entries refused. */
function parseBoardEntries(
  raw: readonly unknown[],
  label: string,
  log: (line: string) => void,
): { entries: SkillsShEntry[]; refused: number } {
  const entries: SkillsShEntry[] = [];
  let valid = 0;
  let refused = 0;
  for (const item of raw) {
    const parsed = rawEntry.safeParse(item);
    if (!parsed.success) {
      refused += 1;
      log(`${label}: refused a skill: ${issueSummary(parsed.error, 'value')}`);
      continue;
    }
    valid += 1;
    const { source, skillId, installs, change } = parsed.data;
    const repository = githubRepository.safeParse(source).success ? parseRepository(source) : undefined;
    if (repository === undefined) continue;
    try {
      repositoryId(repository);
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error;
      refused += 1;
      log(`${label}: refused a skill: ${issueSummary(error, 'value')}`);
      continue;
    }
    entries.push({ repository, skillId, installs, ...(change === undefined ? {} : { change }) });
  }
  if (raw.length > 0 && valid === 0) throw new RequestError(`${label}: unexpected entries`);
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

/** Builds per-skill metrics across All time, Trending and Hot; the first occurrence on each board wins. */
function boardMetrics([allTime, trending, hot]: readonly [
  readonly SkillsShEntry[],
  readonly SkillsShEntry[],
  readonly SkillsShEntry[],
]): Map<string, SkillsShMetrics> {
  const metrics = new Map<string, SkillsShMetrics>();
  const touch = (entry: SkillsShEntry) => {
    const key = skillsShKey(entry.repository, entry.skillId);
    const current = metrics.get(key) ?? {};
    metrics.set(key, current);
    return current;
  };
  for (const entry of allTime) {
    const item = touch(entry);
    item.installs ??= entry.installs;
  }
  for (const entry of trending) {
    const item = touch(entry);
    item.installs24h ??= entry.installs;
  }
  let hotRank = 0;
  for (const entry of hot) {
    const item = touch(entry);
    if (item.hotRank !== undefined) continue;
    hotRank += 1;
    item.hotRank = hotRank;
    if (entry.change !== undefined) item.hotChange24h = entry.change;
  }
  return metrics;
}

/** Interleaves the three boards so All time, Trending and Hot all advance together in each daily run. */
function indexBoards(lists: readonly [readonly SkillsShEntry[], readonly SkillsShEntry[], readonly SkillsShEntry[]]) {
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
  return { repositories: [...repositories.values()], ranks, soleSkillIds, metrics: boardMetrics(lists) };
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
  const parsed = z.array(z.unknown()).safeParse(extractInitialSkills(html, label));
  if (!parsed.success) throw new RequestError(`${label}: unexpected entries: ${issueSummary(parsed.error, 'value')}`);
  return parseBoardEntries(parsed.data, label, log);
}

/** Translates a skills.sh board to the current names of any repositories GitHub reported as renamed. */
export function currentSkillsSh(board: SkillsShBoard, renames: Renames): SkillsShBoard {
  if (renames.size === 0) return board;
  const rename = (entries: readonly SkillsShEntry[]) =>
    entries.map((entry) => ({ ...entry, repository: currentRepository(entry.repository, renames) }));
  const boards = [rename(board.boards[0]), rename(board.boards[1]), rename(board.boards[2])] as const;
  return { boards, ...indexBoards(boards), refused: board.refused };
}

/** Prefers standard `skills/`, then `.agents/skills/`, then `.claude/skills/`, so symlinked copies collapse to one item. */
function pathPriority(path: string): number {
  if (path.startsWith('skills/')) return 0;
  if (path.startsWith('.agents/skills/')) return 1;
  if (path.startsWith('.claude/skills/')) return 2;
  return 3;
}

function isPreferredPath(candidatePath: string, seenPath: string): boolean {
  const [candidatePriority, seenPriority] = [pathPriority(candidatePath), pathPriority(seenPath)];
  return (
    candidatePriority < seenPriority || (candidatePriority === seenPriority && byCodeUnits(candidatePath, seenPath) < 0)
  );
}

function lookupKey(location: GitHubLocation, name: string, board: SkillsShBoard): string | undefined {
  const direct = skillsShKey(location, name);
  if (board.ranks.has(direct)) return direct;
  if (location.path !== '') return undefined;
  const repoId = repositoryId(location);
  const soleId = board.soleSkillIds.get(repoId);
  return soleId === undefined ? undefined : `${repoId}/${soleId}`;
}

/** Lookup key in `board.ranks` for a skill candidate, falling back to a sole root skill when the repo holds one skills.sh entry. */
export function skillsShCandidateKey({ location, name }: Located, board: SkillsShBoard): string | undefined {
  return lookupKey(location, name, board);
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
    const key = skillsShCandidateKey(candidate, board);
    const rank = key === undefined ? undefined : board.ranks.get(key);
    if (key === undefined || rank === undefined) continue;
    const seen = best.get(key);
    if (seen === undefined || isPreferredPath(candidate.location.path, seen.candidate.location.path))
      best.set(key, { candidate, rank });
  }
  const entries = [...best.values()].toSorted((first, second) => first.rank - second.rank);
  return {
    matched: entries.map(({ candidate }) => candidate),
    rankById: new Map(entries.map(({ candidate, rank }) => [candidate.id, rank])),
  };
}

/** The folder that names a skill on skills.sh: the last path segment, or the repository for a skill at its root. */
function skillFolder({ repo, path }: GitHubLocation): string {
  return path === '' ? repo : (path.split('/').at(-1) ?? '');
}

/**
 * Maps built skill records to their skills.sh metrics, keeping at most one canonical record per `(repository, skillId)`
 * in `pathPriority` then code-unit order so mirrored copies never duplicate install counts or `hotRank`.
 */
export function skillsShMetrics(
  records: readonly Pick<ScoredRecord, 'kind' | 'id' | 'location'>[],
  board: SkillsShBoard,
): Map<string, SkillsShMetrics> {
  const best = new Map<string, { id: string; path: string; metrics: SkillsShMetrics }>();
  for (const record of records) {
    if (record.kind !== 'skill') continue;
    const key = lookupKey(record.location, skillFolder(record.location), board);
    const metrics = key === undefined ? undefined : board.metrics.get(key);
    if (key === undefined || metrics === undefined) continue;
    const seen = best.get(key);
    if (seen === undefined || isPreferredPath(record.location.path, seen.path))
      best.set(key, { id: record.id, path: record.location.path, metrics });
  }
  return new Map([...best.values()].map(({ id, metrics }) => [id, metrics]));
}

// A row of a repository page links a skill of the repository and ends with its install count.
const skillRowPattern = /<a\b[^>]*\shref="\/([^"/]+)\/([^"/]+)\/([^"/?#]+)"[^>]*>([\s\S]*?)<\/a>/g;
const spanPattern = /<span\b[^>]*>([^<]*)<\/span>/g;
// The page shows a count as `534`, `986.4K` or `1.2M`.
const shownCountPattern = /^(\d+(?:\.\d+)?)([KMB]?)$/;
const countUnits: Readonly<Record<string, number>> = { '': 1, K: 1e3, M: 1e6, B: 1e9 };

function shownCount(text: string, label: string): number {
  const [, digits, unit] = shownCountPattern.exec(text.trim()) ?? [];
  const scale = unit === undefined ? undefined : countUnits[unit];
  if (digits === undefined || scale === undefined) throw new RequestError(`${label}: unexpected install count`);
  return Math.round(Number(digits) * scale);
}

function decodedSkillId(segment: string, label: string): string {
  try {
    return decodeURIComponent(segment).toLowerCase();
  } catch (error) {
    throw new RequestError(`${label}: invalid skill link`, { cause: error });
  }
}

/** The lowercase skillId and install count of a row that links a skill of the repository, else undefined. */
function skillRow(match: RegExpExecArray, repositoryPath: string, label: string): [string, number] | undefined {
  const [, owner = '', repo = '', skillId = '', row = ''] = match;
  if (`/${owner}/${repo}`.toLowerCase() !== repositoryPath) return undefined;
  const shown = [...row.matchAll(spanPattern)].at(-1)?.[1];
  if (shown === undefined) throw new RequestError(`${label}: a skill row without an install count`);
  return [decodedSkillId(skillId, label), shownCount(shown, label)];
}

/** The install counts a repository page shows, by lowercase skillId; a page without a skill row has changed its layout. */
function pageInstalls(html: string, repositoryPath: string, label: string): Map<string, number> {
  const installs = new Map<string, number>();
  for (const match of html.matchAll(skillRowPattern)) {
    const [id, shown] = skillRow(match, repositoryPath, label) ?? [];
    if (id !== undefined && shown !== undefined && !installs.has(id)) installs.set(id, shown);
  }
  if (installs.size === 0) throw new RequestError(`${label}: no skill rows`);
  return installs;
}

const notListed = (failure: unknown) => failure instanceof AnswerStatusError && failure.status === 404;

/** The install counts of one repository's skills.sh page; empty when skills.sh has no page for the repository. */
async function readRepositoryPage(
  client: HttpClient,
  { owner, repo }: Repository,
  signal: AbortSignal,
): Promise<Map<string, number>> {
  // skills.sh redirects any other case to the lowercase path, and the client answers rather than follows a redirect.
  const path = `/${owner}/${repo}`.toLowerCase();
  const label = `skills.sh ${path}`;
  try {
    const html = await client.getText(`${baseUrl}${path}`, {
      accept: 'text/html',
      maxBytes: maxPageBytes,
      label,
      handled: notListed,
      signal,
    });
    return pageInstalls(html, path, label);
  } catch (error) {
    if (notListed(error)) return new Map();
    throw error;
  }
}

type PagedSkill = Pick<ScoredRecord, 'kind' | 'id' | 'location'> & { value: Pick<ScoredRecord['value'], 'name'> };

/**
 * The count of the skill on its repository page: the row of its frontmatter name, which skills.sh lists it by, else of
 * its folder, else the only row for a skill at the root, else 0.
 */
function pageCount({ location, value }: PagedSkill, page: ReadonlyMap<string, number>): number {
  const own = page.get(value.name.toLowerCase()) ?? page.get(skillFolder(location).toLowerCase());
  if (own !== undefined) return own;
  const [only, ...rest] = page.values();
  return location.path === '' && only !== undefined && rest.length === 0 ? only : 0;
}

/**
 * The installs of each skill record as its repository's skills.sh page shows them, 0 when the page does not list the
 * skill. The skills of a page that could not be read get no count; a failed request stops the client, so the later
 * pages go unrequested.
 */
export async function readSkillInstalls(
  client: HttpClient,
  records: readonly PagedSkill[],
  log: (line: string) => void,
  signal: AbortSignal,
): Promise<Map<string, number>> {
  const skills = records.filter((record) => record.kind === 'skill');
  const repositories = [...new Map(skills.map(({ location }) => [repositoryId(location), location]))].toSorted(
    ([first], [second]) => byCodeUnits(first, second),
  );
  const pages = new Map<string, ReadonlyMap<string, number>>();
  const failures = await repositories.reduce<Promise<RequestError[]>>(async (earlier, [id, location]) => {
    const failed = await earlier;
    signal.throwIfAborted();
    try {
      pages.set(id, await readRepositoryPage(client, location, signal));
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      failed.push(error);
    }
    return failed;
  }, Promise.resolve([]));
  const [first] = failures;
  if (first !== undefined) log(`skills.sh: ${failures.length} repository pages unread, the first: ${first.message}`);
  return new Map(
    skills.flatMap((skill) => {
      const page = pages.get(repositoryId(skill.location));
      return page === undefined ? [] : [[skill.id, pageCount(skill, page)] as const];
    }),
  );
}

/** Reads the public All time, Trending and Hot pages of skills.sh sequentially through its own client, without any GitHub token. */
export async function readSkillsSh(
  client: HttpClient,
  log: (line: string) => void,
  signal: AbortSignal,
): Promise<SkillsShBoard> {
  const allTime = await readBoard(client, boardPaths[0], log, signal);
  const trending = await readBoard(client, boardPaths[1], log, signal);
  const hot = await readBoard(client, boardPaths[2], log, signal);
  const boards = [allTime.entries, trending.entries, hot.entries] as const;
  return { boards, ...indexBoards(boards), refused: allTime.refused + trending.refused + hot.refused };
}
