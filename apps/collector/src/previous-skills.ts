import { itemId, itemName, sourceId } from '@directory/contracts';
import { z } from 'zod';
import type { Located } from './candidate.ts';
import type { DataFiles } from './data-files.ts';
import { type GitHubLocation, locationId, parseRepository, repositoryId } from './github-location.ts';
import { jsonText } from './json-text.ts';

const links = z.looseObject({ source: z.string().optional(), homepage: z.string().optional() });
const copyFrom = z.looseObject({ path: z.string() }).optional();
const pluginRecord = z.looseObject({ id: itemId, kind: z.literal('plugin'), links });
const skillRecord = z.looseObject({
  id: itemId,
  name: itemName,
  kind: z.literal('skill'),
  links,
  container: itemId.optional(),
  listedIn: z.array(itemId).optional(),
  provenance: z.array(sourceId).optional(),
  copyFrom,
});

const treePattern = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/(.+)$/;

function splitTreeRest(rest: string, knownPath?: string): { ref: string; path: string } | undefined {
  if (knownPath !== undefined && knownPath !== '' && rest.endsWith(`/${knownPath}`)) {
    const ref = rest.slice(0, -(knownPath.length + 1));
    return ref === '' ? undefined : { ref, path: knownPath };
  }
  const slash = rest.indexOf('/');
  if (slash <= 0 || slash === rest.length - 1) return undefined;
  return { ref: rest.slice(0, slash), path: rest.slice(slash + 1) };
}

/** Recovers `{ owner, repo, path, ref }` from a record's GitHub source link, using `copyFrom.path` when a ref holds `/`. */
export function locationFromSourceLink(source: string | undefined, knownPath?: string): GitHubLocation | undefined {
  if (source === undefined) return undefined;
  const tree = treePattern.exec(source);
  if (tree === null) {
    const repository = parseRepository(source);
    return repository === undefined ? undefined : { ...repository, path: '', ref: 'HEAD' };
  }
  const repository = parseRepository(tree[1] ?? '');
  const parts = splitTreeRest(tree[2] ?? '', knownPath);
  return repository === undefined || parts === undefined ? undefined : { ...repository, ...parts };
}

export interface PreviousSkills {
  /** Skill candidates recovered from the previous run's published records, ready to re-verify on GitHub. */
  candidates: Located[];
  /** Plugin container locations recovered from the previous run so manifest licenses still apply. */
  containers: Map<string, GitHubLocation>;
}

/** Recovers the GitHub location of every published plugin record in `previous`, keyed by plugin id. */
function previousPluginLocations(previous: DataFiles): Map<string, GitHubLocation> {
  const locations = new Map<string, GitHubLocation>();
  for (const [path, text] of previous) {
    if (!path.startsWith('records/plugin/')) continue;
    const parsed = jsonText.pipe(pluginRecord).safeParse(text);
    if (!parsed.success) continue;
    const location = locationFromSourceLink(parsed.data.links.source);
    if (location !== undefined) locations.set(parsed.data.id, location);
  }
  return locations;
}

function resolveContainer(
  container: string,
  location: GitHubLocation,
  plugins: ReadonlyMap<string, GitHubLocation>,
): GitHubLocation | undefined {
  return (
    plugins.get(container) ??
    (container === repositoryId(location) ? { ...location, path: '', ref: 'HEAD' } : undefined)
  );
}

function toPreviousCandidate(record: z.infer<typeof skillRecord>, location: GitHubLocation): Located {
  const { source, homepage } = record.links;
  return {
    kind: 'skill',
    id: record.id,
    name: record.name,
    links: { ...(source === undefined ? {} : { source }), ...(homepage === undefined ? {} : { homepage }) },
    location,
    ...(record.container === undefined ? {} : { container: record.container }),
    listedIn: record.listedIn ?? [],
    provenance: record.provenance ?? ['github'],
  };
}

/**
 * Reads previously published live skills from `previous` so they stay listed across runs while they still exist on
 * GitHub and are not excluded. A skill whose container plugin cannot be located is left out so its manifest license
 * cannot be skipped.
 */
export function readPreviousSkills(previous: DataFiles): PreviousSkills {
  const plugins = previousPluginLocations(previous);
  const candidates: Located[] = [];
  const containers = new Map<string, GitHubLocation>();
  for (const [path, text] of previous) {
    if (!path.startsWith('records/skill/')) continue;
    const record = jsonText.pipe(skillRecord).safeParse(text).data;
    if (record === undefined) continue;
    const location = locationFromSourceLink(record.links.source, record.copyFrom?.path);
    if (location === undefined || locationId(location) !== record.id) continue;
    if (record.container !== undefined) {
      const containerLocation = resolveContainer(record.container, location, plugins);
      if (containerLocation === undefined) continue;
      containers.set(record.container, containerLocation);
    }
    candidates.push(toPreviousCandidate(record, location));
  }
  return { candidates, containers };
}
