import { itemId } from '@directory/contracts';
import { z } from 'zod';
import type { Candidate } from './candidate.ts';
import { byCodeUnits } from './code-unit-order.ts';
import { userAgent } from './github-contents.ts';
import { type GitHubLocation, locationLink, parseRepository, repositoryId } from './github-location.ts';
import { type HttpClient, RequestError } from './http-client.ts';
import { issueSummary } from './issue-summary.ts';
import { jsonText } from './json-text.ts';
import { analyzeMcpServer, type McpServerFacts, registryServer } from './mcp-server-analyzer.ts';
import type { SourceAdapter } from './source-adapter.ts';

/** Headers of every MCP Registry request; its read API needs no authorization. */
export const registryHeaders: Readonly<Record<string, string>> = { 'user-agent': userAgent };

// Registry API: https://modelcontextprotocol.io/registry/registry-aggregators
const listUrl = 'https://registry.modelcontextprotocol.io/v0.1/servers';
const pageSize = 100;
// One page of 100 entries is a few hundred KB; the cap only stops a runaway answer.
const maxPageBytes = 8 * 1024 * 1024;

const official = z.object({
  status: z.enum(['active', 'deprecated', 'deleted']),
  publishedAt: z.iso.datetime({ offset: true }),
});
const entry = z.object({
  server: registryServer,
  _meta: z.object({ 'io.modelcontextprotocol.registry/official': official }),
});
const page = z.object({
  servers: z.array(z.unknown()),
  // The registry's cursor is `<name>:<version>`, at most 200 + 1 + 255 characters.
  metadata: z.object({ nextCursor: z.string().min(1).max(456).optional() }),
});

/** A registry server as the run keeps it from its registry entry. */
interface ListedServer {
  name: string;
  repository?: GitHubLocation;
  facts: McpServerFacts;
}

interface ReadEntry {
  server: ListedServer;
  status: 'active' | 'deprecated' | 'deleted';
  publishedAt: number;
}

/**
 * The repository of a registry entry when it is a GitHub repository root, the only place the run reads facts from. Only
 * an `io.github.<account>` namespace, which the registry grants by GitHub login, proves who owns a repository, so a
 * server keeps a repository of that account only; a server in any other namespace counts as without a repository, so
 * it cannot take another repository's stars.
 */
function gitHubRepository(name: string, url: string | undefined): GitHubLocation | undefined {
  // The registry accepts http and www. spellings of a GitHub URL; the link is built from owner and name.
  const path = /^https?:\/\/(?:www\.)?github\.com\/(.*)$/.exec(url ?? '')?.[1];
  const repository = path === undefined ? undefined : parseRepository(path);
  const account = /^io\.github\.([^/]+)\//.exec(name)?.[1];
  if (repository === undefined || account?.toLowerCase() !== repository.owner.toLowerCase()) return undefined;
  return { ...repository, path: '', ref: 'HEAD' };
}

function readEntry(raw: unknown): ReadEntry {
  const { server, _meta } = entry.parse(raw);
  const { status, publishedAt } = _meta['io.modelcontextprotocol.registry/official'];
  const repository = gitHubRepository(server.name, server.repository?.url);
  return {
    server: {
      name: server.name,
      ...(repository && { repository }),
      // A deleted server is dropped before its facts are used.
      facts: analyzeMcpServer(server, status === 'deleted' ? 'active' : status),
    },
    status,
    publishedAt: Date.parse(publishedAt),
  };
}

type Log = (line: string) => void;

/** The registry's client and the run's log; the signal ends the read once the run has failed. */
interface Reader {
  client: HttpClient;
  log: Log;
  signal: AbortSignal;
}

function keepLatest(entries: Map<string, ReadEntry>, read: ReadEntry): void {
  const seen = entries.get(read.server.name);
  if (seen === undefined || read.publishedAt >= seen.publishedAt) entries.set(read.server.name, read);
}

/**
 * Reads every page of the latest versions and keeps the latest entry of each server; an entry the contract refuses is
 * logged by its index and left out, an answer that is no page stops the read.
 */
async function readListing({ client, log, signal }: Reader) {
  const entries = new Map<string, ReadEntry>();
  let refused = 0;
  const listing = `${listUrl}?${new URLSearchParams({ version: 'latest', limit: String(pageSize) }).toString()}`;
  // Each page needs the cursor of the one before; the client's request cap stops a cursor that never ends.
  const readPage = async (cursor: string | undefined, pageIndex: number): Promise<void> => {
    signal.throwIfAborted();
    const url = cursor === undefined ? listing : `${listing}&${new URLSearchParams({ cursor }).toString()}`;
    // The cursor holds a publisher's version text, so the log and the errors name the page by its index.
    const label = `${listing} (page ${pageIndex})`;
    const text = await client.getText(url, { accept: 'application/json', maxBytes: maxPageBytes, label });
    const answer = jsonText.pipe(page).safeParse(text);
    if (!answer.success) throw new RequestError(`${label}: no page: ${issueSummary(answer.error, 'value')}`);
    const { servers, metadata } = answer.data;
    for (const [index, raw] of servers.entries()) {
      try {
        keepLatest(entries, readEntry(raw));
      } catch (error) {
        if (!(error instanceof z.ZodError)) throw error;
        refused += 1;
        log(`mcp-registry: refused page ${pageIndex} servers[${index}]: ${issueSummary(error, 'value')}`);
      }
    }
    if (metadata.nextCursor !== undefined) await readPage(metadata.nextCursor, pageIndex + 1);
  };
  await readPage(undefined, 0);
  return { entries: [...entries.values()], refused };
}

function candidate(server: ListedServer): Candidate {
  // A repository name too long for an id refuses this server here, not the run where the facts are read.
  if (server.repository !== undefined) repositoryId(server.repository);
  const links = { registry: `${listUrl}/${encodeURIComponent(server.name)}/versions/latest` };
  return {
    kind: 'mcp-server',
    id: itemId.parse(server.name.toLowerCase().replace('/', '.')),
    name: server.name,
    links: server.repository === undefined ? links : { source: locationLink(server.repository), ...links },
    ...(server.repository && { location: server.repository }),
    listedIn: [],
    provenance: ['mcp-registry'],
    mcpServer: server.facts,
  };
}

/** The candidates of the servers; a server whose id another server already has is refused, not merged into it. */
function candidates(servers: Iterable<ListedServer>, log: Log) {
  const found = new Map<string, Candidate>();
  let refused = 0;
  // Code unit order, so which of two servers with one id is kept does not depend on the registry's order.
  for (const server of [...servers].toSorted((first, second) => byCodeUnits(first.name, second.name))) {
    try {
      const built = candidate(server);
      if (found.has(built.id)) {
        refused += 1;
        log(`mcp-registry: ${built.id}: refused: another server has this id`);
        continue;
      }
      found.set(built.id, built);
    } catch (error) {
      if (!(error instanceof z.ZodError)) throw error;
      refused += 1;
      log(`mcp-registry: refused a server: ${issueSummary(error, 'value')}`);
    }
  }
  return { found: [...found.values()], refused };
}

/**
 * The MCP Registry adapter; it reads through its own client, without the GitHub token. Every run reads the whole
 * registry, as the most starred servers are chosen from all of it and the published data keeps only those. A deleted
 * server is left out. A read that stops before its last page fails the run. Once `signal` aborts, no further page is
 * read.
 */
export function mcpRegistryAdapter(signal: AbortSignal): SourceAdapter {
  return {
    id: 'mcp-registry',
    async collect(client, log) {
      const listing = await readListing({ client, log, signal });
      const servers = listing.entries.filter(({ status }) => status !== 'deleted').map(({ server }) => server);
      const { found, refused } = candidates(servers, log);
      return {
        candidates: found,
        refused: listing.refused + refused,
        read: {
          id: 'mcp-registry',
          withoutRepository: servers.filter(({ repository }) => repository === undefined).length,
          requests: client.requests,
        },
      };
    },
  };
}
