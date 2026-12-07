import type { Pin, SourceId, SourceKind } from '@directory/contracts';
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

/**
 * Joins candidates of one kind and id, such as a plugin two marketplaces list, keeping the first one's facts but an entry
 * license, which only the entry in the plugin's own repository carries.
 */
export function mergeCandidates(candidates: readonly Candidate[]): Candidate[] {
  const merged = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const key = `${candidate.kind} ${candidate.id}`;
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
  return [...merged.values()];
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
