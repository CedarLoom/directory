import {
  classifySource,
  httpsUrl,
  itemName,
  marketplaceEntry,
  marketplaceFile,
  type SourceId,
} from '@directory/contracts';
import { ZodError, z } from 'zod';
import type { Candidate } from './candidate.ts';
import { readRepositoryFile, type Repository } from './github-contents.ts';
import {
  entryNameId,
  type GitHubLocation,
  joinPath,
  locateSource,
  locationId,
  locationLink,
  repositoryId,
} from './github-location.ts';
import { AnswerStatusError, type HttpClient } from './http-client.ts';
import { issueSummary } from './issue-summary.ts';
import { jsonText } from './json-text.ts';
import { licenseField } from './plugin-analyzer.ts';
import type { SourceAdapter, SourceResult } from './source-adapter.ts';

// The largest file read, the community marketplace, has about 1.6 MB.
const marketplaceMaxBytes = 8 * 1024 * 1024;

/** Where an agent's marketplace file lives and how its entries name their plugins. */
export interface MarketplaceFormat {
  path: string;
  /** The `source` of an entry in the form `classifySource` reads. */
  source: (value: unknown) => unknown;
  /** The marketplace is Claude Code's, whose entries `/plugin install` names. */
  claudeCode: boolean;
}

export const claudeCodeFormat: MarketplaceFormat = {
  path: '.claude-plugin/marketplace.json',
  source: (value) => value,
  claudeCode: true,
};

// A `local` source is a path from the marketplace root: https://developers.openai.com/codex/plugins/build/.
const localSource = z.object({ source: z.literal('local'), path: z.string() });

export const codexFormat: MarketplaceFormat = {
  path: '.agents/plugins/marketplace.json',
  source: (value) => localSource.safeParse(value).data?.path ?? value,
  claudeCode: false,
};

/** A marketplace file as its entries see it: the source that read it, where it lives, its id, its `name` and format. */
interface Listing {
  source: SourceId;
  marketplace: GitHubLocation;
  marketplaceId: string;
  name: string;
  format: MarketplaceFormat;
  /** The ref the file is on when not the default branch, which `/plugin marketplace add <repository>` reads: no install command then. */
  fileRef?: string;
}

/** A skill folder an entry lists, named by its folder. */
function skillCandidate(location: GitHubLocation, container: string, listing: Listing): Candidate {
  const base = location.path.split('/').at(-1) ?? '';
  return {
    kind: 'skill',
    id: locationId(location),
    name: itemName.parse(base),
    links: { source: locationLink(location) },
    location,
    container,
    listedIn: [listing.marketplaceId],
    provenance: [listing.source],
  };
}

/**
 * The license field of an entry whose plugin sits in the marketplace's own repository; for another repository's plugin
 * the marketplace may hold no rights to grant one.
 */
function ownLicense(value: unknown, location: GitHubLocation | undefined, listing: Listing): string | undefined {
  const own = location !== undefined && repositoryId(location) === repositoryId(listing.marketplace);
  return own ? licenseField(value) : undefined;
}

/** What `/plugin install` names, only where `/plugin marketplace add` reads the file: Claude Code's, on the default branch. */
function installs(listing: Listing, plugin: string) {
  if (!listing.format.claudeCode || listing.fileRef !== undefined) return {};
  const { owner, repo } = listing.marketplace;
  return {
    installs: [{ marketplace: listing.marketplaceId, repository: `${owner}/${repo}`, name: listing.name, plugin }],
  };
}

/** The plugin of one entry and the skills it lists; a plugin without a location of its own is identified by its name. */
export function entryCandidates(raw: unknown, listing: Listing): Candidate[] {
  const entry = marketplaceEntry.parse(raw);
  const entrySource = listing.format.source(entry.source);
  const source = classifySource(entrySource);
  const location = locateSource(entrySource, source.kind, listing.marketplace);
  const located = location !== undefined && locationId(location) !== listing.marketplaceId;
  const id = located ? locationId(location) : entryNameId(listing.marketplace, entry.name);
  // A homepage off the allow-listed hosts is not stored.
  const homepage = httpsUrl.safeParse(entry.homepage);
  const license = ownLicense(entry.license, location, listing);
  const plugin: Candidate = {
    kind: 'plugin',
    id,
    name: entry.name,
    links: {
      ...(location === undefined ? {} : { source: locationLink(location) }),
      ...(homepage.success ? { homepage: homepage.data } : {}),
    },
    ...(location === undefined ? {} : { location }),
    listedIn: [listing.marketplaceId],
    provenance: [listing.source],
    ...installs(listing, entry.name),
    source,
    ...(license === undefined ? {} : { entryLicense: license }),
  };
  const skills =
    location === undefined
      ? []
      : (entry.skills ?? [])
          .map((path) => joinPath(location.path, path))
          // A skill at the plugin folder would take the plugin's place.
          .filter((path) => path !== location.path)
          .map((path) => skillCandidate({ ...location, path }, id, listing));
  return [plugin, ...skills];
}

const notFound = (failure: unknown) => failure instanceof AnswerStatusError && failure.status === 404;

/** A missing marketplace file in a repository that still exists is an error; only a missing repository drops out. */
async function repositoryIsGone(client: HttpClient, { owner, repo }: Repository): Promise<boolean> {
  try {
    await client.getText(`https://api.github.com/repos/${owner}/${repo}`, {
      accept: 'application/vnd.github+json',
      maxBytes: 1024 * 1024,
      handled: notFound,
    });
    return false;
  } catch (error) {
    if (notFound(error)) return true;
    throw error;
  }
}

/** A repository whose marketplace file is on another ref than its default branch, whose head still holds the plugins. */
export interface MarketplaceRepository extends Repository {
  marketplaceRef?: string;
}

/** The marketplace file's text, or nothing when its repository is gone. */
async function readFile(
  client: HttpClient,
  repository: Repository & { ref?: string | undefined },
  path: string,
  log: (line: string) => void,
): Promise<string | undefined> {
  try {
    // A 404 leaves the client running, so the repository can be asked for.
    return await readRepositoryFile(client, repository, path, { maxBytes: marketplaceMaxBytes, handled: notFound });
  } catch (error) {
    if (!notFound(error) || !(await repositoryIsGone(client, repository))) throw error;
    log(`${repository.owner}/${repository.repo}: repository not found, left out`);
    return undefined;
  }
}

async function readMarketplace(
  client: HttpClient,
  { marketplaceRef, ...repository }: MarketplaceRepository,
  { source, format }: { source: SourceId; format: MarketplaceFormat },
  log: (line: string) => void,
): Promise<SourceResult> {
  const text = await readFile(client, { ...repository, ref: marketplaceRef }, format.path, log);
  if (text === undefined) return { candidates: [], refused: 0 };
  const marketplace = { ...repository, path: '', ref: 'HEAD' };
  const file = jsonText.pipe(marketplaceFile).parse(text);
  const listing = {
    source,
    marketplace,
    marketplaceId: locationId(marketplace),
    name: file.name,
    format,
    ...(marketplaceRef === undefined ? {} : { fileRef: marketplaceRef }),
  };
  const candidates: Candidate[] = [
    {
      kind: 'marketplace',
      id: listing.marketplaceId,
      name: file.name,
      links: { source: locationLink(marketplace) },
      location: marketplace,
      listedIn: [],
      provenance: [source],
      pluginCount: file.plugins.length,
    },
  ];
  let refused = 0;
  for (const [index, raw] of file.plugins.entries()) {
    try {
      candidates.push(...entryCandidates(raw, listing));
    } catch (error) {
      if (!(error instanceof ZodError)) throw error;
      refused += 1;
      log(`${listing.marketplaceId}: refused plugins[${index}]: ${issueSummary(error, 'entry')}`);
    }
  }
  return { candidates, refused };
}

/** An adapter that reads the marketplace file of each repository, Claude Code's unless another format is given. */
export function marketplaceAdapter(
  id: SourceId,
  repositories: readonly MarketplaceRepository[],
  format = claudeCodeFormat,
): SourceAdapter {
  return {
    id,
    async collect(client, log) {
      const results = await Promise.all(
        repositories.map((repository) => readMarketplace(client, repository, { source: id, format }, log)),
      );
      return {
        candidates: results.flatMap((result) => result.candidates),
        refused: results.reduce((sum, result) => sum + result.refused, 0),
      };
    },
  };
}
