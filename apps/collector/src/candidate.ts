import type { Pin, SourceId, SourceKind } from '@directory/contracts';
import { byCodeUnits } from './code-unit-order.ts';
import { type GitHubLocation, locationLink, repositoryId } from './github-location.ts';
import type { HookFileFacts } from './hook-analyzer.ts';
import type { MarketplaceEntries } from './marketplace-analyzer.ts';
import type { McpServerFacts } from './mcp-server-analyzer.ts';

/** A marketplace that lists a plugin: its id, its repository, the `name` of its file and the name of the plugin's entry. */
interface Install {
  marketplace: string;
  repository: string;
  name: string;
  plugin: string;
}

/** A candidate GitHub holds; only these get records. */
export type Located = Candidate & { location: GitHubLocation };

/** An item a source names, before analysis: ids, names, links and facts, no third-party text. */
export interface Candidate {
  kind: 'marketplace' | 'plugin' | 'skill' | 'agent' | 'hook' | 'mcp-server' | 'output-style';
  id: string;
  name: string;
  links: { source?: string; homepage?: string; registry?: string };
  /** Where the item lives on GitHub; absent for npm, archive and command sources, other hosts and an MCP server without a GitHub repository. */
  location?: GitHubLocation;
  /** The id of the plugin a skill, agent, hooks file or output style belongs to. */
  container?: string;
  /** Ids of the marketplaces that list the item. */
  listedIn: string[];
  provenance: SourceId[];
  /** A plugin's marketplaces on GitHub with what their install commands name, by marketplace id. */
  installs?: Install[];
  /** A plugin's source kind and pin as its marketplace entry sets them. */
  source?: { kind: SourceKind; pin: Pin };
  /**
   * The license field of a plugin's marketplace entry when the plugin sits in the marketplace's own repository; it is the
   * plugin manifest's license field when the plugin has no plugin.json or one with an empty or no license field.
   */
  entryLicense?: string;
  /** A marketplace's plugin entries. */
  entries?: MarketplaceEntries;
  /** A hooks file's facts, read when the inspection found it. */
  hooks?: HookFileFacts;
  /** An MCP server's facts as its registry entry gives them. */
  mcpServer?: McpServerFacts;
}

function union<T>(first: readonly T[], second: readonly T[]): T[] {
  return [...new Set([...first, ...second])];
}

/** The installs of both, one per marketplace, ordered by marketplace id so a change in source order changes no record. */
function installUnion(first: readonly Install[], second: readonly Install[]): Install[] {
  const byMarketplace = new Map([...second, ...first].map((install) => [install.marketplace, install]));
  return [...byMarketplace.values()].toSorted((one, other) => (one.marketplace < other.marketplace ? -1 : 1));
}

/** A candidate left out as another one has its id, and why. */
export interface Collision {
  candidate: Candidate;
  detail: string;
}

const keyOf = ({ kind, id }: Candidate) => `${kind} ${id}`;

/**
 * The path each kind and id keeps, the first in code-unit order: ids are lower case, so folders that differ only by case
 * share one.
 */
function keptPaths(candidates: readonly Candidate[]): Map<string, string> {
  const paths = new Map<string, string>();
  for (const candidate of candidates) {
    const seen = paths.get(keyOf(candidate));
    const path = candidate.location?.path;
    if (path !== undefined && (seen === undefined || byCodeUnits(path, seen) < 0)) paths.set(keyOf(candidate), path);
  }
  return paths;
}

/** Leaves out a candidate at another path than the one its kind and id keep, each listing a collision of its own. */
function firstPaths(candidates: readonly Candidate[], collisions: Collision[]): Candidate[] {
  const paths = keptPaths(candidates);
  return candidates.filter((candidate) => {
    const path = candidate.location?.path;
    const kept = paths.get(keyOf(candidate));
    if (path === undefined || kept === undefined || path === kept) return true;
    collisions.push({ candidate, detail: `the path ${path} has the id of the path ${kept}` });
    return false;
  });
}

function samePlace(one: GitHubLocation | undefined, other: GitHubLocation | undefined): boolean {
  return (
    one !== undefined && other !== undefined && repositoryId(one) === repositoryId(other) && one.path === other.path
  );
}

/**
 * Leaves out a candidate whose id an item of a kind earlier in code-unit order has, as ids are unique across kinds; items
 * of one folder, such as a plugin and the skill it is, share their id.
 */
function uniqueIds(candidates: readonly Candidate[], collisions: Collision[]): Candidate[] {
  const first = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const seen = first.get(candidate.id);
    if (seen === undefined || byCodeUnits(candidate.kind, seen.kind) < 0) first.set(candidate.id, candidate);
  }
  return candidates.filter((candidate) => {
    const kept = first.get(candidate.id);
    if (kept === undefined || kept.kind === candidate.kind || samePlace(kept.location, candidate.location)) return true;
    collisions.push({ candidate, detail: `the ${candidate.kind} has the id of the ${kept.kind}` });
    return false;
  });
}

/**
 * Joins candidates of one kind and id, such as a plugin two marketplaces list, keeping the first one's facts but an entry
 * license, which only the entry in the plugin's own repository carries. Of candidates of one kind and id at different
 * paths, and of candidates of one id and different kinds in different places, only the first in code-unit order of the
 * path or the kind is kept; each one left out is a collision.
 */
export function mergeCandidates(candidates: readonly Candidate[]): { merged: Candidate[]; collisions: Collision[] } {
  const collisions: Collision[] = [];
  const merged = new Map<string, Candidate>();
  for (const candidate of firstPaths(candidates, collisions)) {
    const key = keyOf(candidate);
    const seen = merged.get(key);
    const entryLicense = seen?.entryLicense ?? candidate.entryLicense;
    const installs = installUnion(seen?.installs ?? [], candidate.installs ?? []);
    merged.set(
      key,
      seen === undefined
        ? candidate
        : {
            ...seen,
            listedIn: union(seen.listedIn, candidate.listedIn),
            provenance: union(seen.provenance, candidate.provenance),
            ...(entryLicense === undefined ? {} : { entryLicense }),
            ...(installs.length === 0 ? {} : { installs }),
          },
    );
  }
  return { merged: uniqueIds([...merged.values()], collisions), collisions };
}

/** The only value of a list, or undefined for an empty list or one of several values. */
export function sole<T>(values: readonly T[]): T | undefined {
  const [only, ...others] = values;
  return others.length === 0 ? only : undefined;
}

/**
 * Gives a plugin listed at the root of a repository whose own marketplace lists one plugin there that plugin's id, name,
 * links, location and source, as its own entry is authoritative, and its listed skills that container and its ref, so
 * both listings join; with several there, which one it is cannot be told.
 */
export function joinRootPlugins(candidates: readonly Candidate[]): Candidate[] {
  const own = new Map<string, Map<string, Located>>();
  for (const candidate of candidates) {
    const { kind, id, location } = candidate;
    // At a repository root only an entry of the repository's own marketplace has an id other than the repository's.
    if (kind !== 'plugin' || location?.path !== '' || id === repositoryId(location)) continue;
    const named = own.get(repositoryId(location)) ?? new Map<string, Located>();
    if (!named.has(id)) named.set(id, { ...candidate, location });
    own.set(repositoryId(location), named);
  }
  const entries = new Map(
    [...own].flatMap(([repository, named]) => {
      const only = sole([...named.values()]);
      return only === undefined ? [] : [[repository, only] as const];
    }),
  );
  return candidates.map((candidate) => {
    const entry = candidate.kind === 'plugin' ? entries.get(candidate.id) : undefined;
    if (entry !== undefined) {
      const { source: _source, ...rest } = candidate;
      const { id, name, links, location } = entry;
      return { ...rest, id, name, links, location, ...(entry.source === undefined ? {} : { source: entry.source }) };
    }
    const container = candidate.container === undefined ? undefined : entries.get(candidate.container);
    if (container === undefined) return candidate;
    // A listed skill is read at its plugin's ref, so both come from one commit.
    const location = candidate.location && { ...candidate.location, ref: container.location.ref };
    return {
      ...candidate,
      container: container.id,
      ...(location === undefined ? {} : { location, links: { ...candidate.links, source: locationLink(location) } }),
    };
  });
}
