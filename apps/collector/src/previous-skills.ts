import { httpsUrl, itemId, itemName } from '@directory/contracts';
import { z } from 'zod';
import type { Located } from './candidate.ts';
import type { DataFiles } from './data-files.ts';
import { type GitHubLocation, locationId, parseRepository } from './github-location.ts';
import { jsonText } from './json-text.ts';

const skillFilePrefix = 'records/skill/';
const treePrefix = '/tree/';

function matchesLocationId(location: GitHubLocation, id: string): boolean {
  try {
    return locationId(location) === id;
  } catch {
    return false;
  }
}

function matchTreeLocation(
  repository: Pick<GitHubLocation, 'owner' | 'repo'>,
  treeRest: string,
  id: string,
): GitHubLocation | undefined {
  for (let slash = treeRest.indexOf('/'); slash !== -1; slash = treeRest.indexOf('/', slash + 1)) {
    const ref = treeRest.slice(0, slash);
    const path = treeRest.slice(slash + 1);
    if (ref === '' || path === '') continue;
    const location: GitHubLocation = { ...repository, ref, path };
    if (matchesLocationId(location, id)) return location;
  }
  return undefined;
}

/** Recovers a GitHub location from a record's `links.source`, verifying every `/` split of `/tree/<ref>/<path>` against `id`. */
export function locationFromSourceLink(source: string, id: string): GitHubLocation | undefined {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return undefined;
  }
  if (url.hostname !== 'github.com') return undefined;
  const [owner, repo, ...rest] = url.pathname.replace(/^\/+|\/+$/g, '').split('/');
  const repository = owner === undefined || repo === undefined ? undefined : parseRepository(`${owner}/${repo}`);
  if (repository === undefined) return undefined;
  if (rest.length === 0) {
    const root: GitHubLocation = { ...repository, path: '', ref: 'HEAD' };
    return matchesLocationId(root, id) ? root : undefined;
  }
  const tail = `/${rest.join('/')}`;
  return tail.startsWith(treePrefix) ? matchTreeLocation(repository, tail.slice(treePrefix.length), id) : undefined;
}

export interface PreviousSkills {
  candidates: Located[];
  /** Previously published skills whose manifest license came from a shared plugin folder without a single container id. */
  sharedManifestIds: ReadonlySet<string>;
}

const storedSkill = jsonText.pipe(
  z.object({
    id: itemId,
    links: z.object({ source: httpsUrl.optional() }),
    container: itemId.optional(),
    license: z.object({ source: z.string().optional() }),
  }),
);
type StoredSkill = z.infer<typeof storedSkill>;

function toPreviousCandidate(record: StoredSkill, source: string, location: GitHubLocation): Located | undefined {
  const folder = location.path === '' ? location.repo : (location.path.split('/').at(-1) ?? location.repo);
  const name = itemName.safeParse(folder);
  if (!name.success) return undefined;
  return {
    kind: 'skill',
    id: record.id,
    name: name.data,
    links: { source },
    location,
    ...(record.container === undefined ? {} : { container: record.container }),
    listedIn: [],
    provenance: ['github'],
  };
}

/**
 * Recovers previously published skills from the prior data folder so live skills stay listed across runs.
 * Folder names are derived from each skill's GitHub path (never from saved frontmatter names), and `listedIn` /
 * `provenance` are left fresh so delisted marketplace memberships never stick.
 */
export function readPreviousSkills(previous: DataFiles, log: (line: string) => void): PreviousSkills {
  const candidates: Located[] = [];
  const sharedManifestIds = new Set<string>();
  for (const [file, text] of previous) {
    if (!file.startsWith(skillFilePrefix) || !file.endsWith('.json')) continue;
    const parsed = storedSkill.safeParse(text);
    if (!parsed.success) {
      log(`${file}: not a skill record, left out of the previous skills`);
      continue;
    }
    const record = parsed.data;
    const source = record.links.source;
    if (source === undefined) continue;
    const location = locationFromSourceLink(source, record.id);
    if (location === undefined) continue;
    const candidate = toPreviousCandidate(record, source, location);
    if (candidate === undefined) continue;
    candidates.push(candidate);
    if (record.container === undefined && record.license.source === 'manifest') sharedManifestIds.add(record.id);
  }
  return { candidates, sharedManifestIds };
}
