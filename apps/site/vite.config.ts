import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import {
  dataFileContract,
  historyFile,
  indexFile,
  isDroppedRecord,
  metaFile,
  recordContracts,
} from '@directory/contracts';
import { lingui } from '@lingui/vite-plugin';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { flagSummary } from './scripts/flag-summaries.ts';
import { writeItemLinks } from './scripts/item-links.ts';
import { skillInstalls } from './scripts/listed-records.ts';
import { repoFacts } from './scripts/repo-facts.ts';
import { codeUses } from './src/code-use.ts';
import type { IndexFile, ItemRecord } from './src/data-types.ts';
import type { TopSeverity } from './src/flag-severity.ts';
import { frontTiles, type TileItem, tileItem } from './src/home/front-tiles.ts';
import { badgePath, scoreBadge } from './src/item/score-badge.ts';
import { isListedRow, kindPaths, kinds } from './src/vocabulary.ts';

const dataFolder = join(import.meta.dirname, 'data/v1');

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(join(dataFolder, path), 'utf8'));
}

/** Refuses a path outside the data layout and parses each used popularity file with its contract. */
function checkLayout(paths: readonly string[], used: ReadonlySet<string>): void {
  for (const path of paths) {
    const contract = dataFileContract(path);
    // No page reads a record of a kind the Directory no longer writes records of, which a run removes later.
    if (contract === undefined && !isDroppedRecord(path)) throw new Error(`${path} is not a file of the data layout`);
    if (used.has(path)) contract?.parse(readJson(path));
  }
}

/**
 * Parses the index and its items' data files at build time, so the pages show only valid data and ship no schema code,
 * and selects the front page tiles, grades the flags and reads whether each item runs code
 * from them.
 */
function validatedData() {
  const paths = readdirSync(dataFolder, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.json'))
    .map((path) => path.split(sep).join('/'));
  const index = indexFile.parse(readJson('index.json'));
  const rawItems: readonly IndexFile['items'][number][] = index.items;
  const items = rawItems.filter(isListedRow);
  // An item that left the index keeps its history and popularity file, which no page loads: the build checks only its path.
  const used = new Set<string>();
  const tileItems: TileItem[] = [];
  const summaries: Record<string, TopSeverity> = {};
  const records: ItemRecord[] = [];
  for (const row of items) {
    const record: ItemRecord = recordContracts[row.kind].parse(readJson(`records/${row.kind}/${row.id}.json`));
    records.push(record);
    for (const entry of record.popularity) if ('ref' in entry) used.add(`popularity/${entry.ref}.json`);
    const historyPath = `history/${row.kind}/${row.id}.json`;
    const history = paths.includes(historyPath) ? historyFile.parse(readJson(historyPath)) : undefined;
    const top = flagSummary(record);
    if (top !== undefined) summaries[`${row.kind}/${row.id}`] = top;
    tileItems.push(tileItem(row, record, history, top));
  }
  if (paths.includes('audit-run.json')) used.add('audit-run.json');
  // The list pages read the rows of their kind from its slice of the index.
  for (const kind of kinds) used.add(`kinds/${kind}.json`);
  checkLayout(paths, used);
  const { runAt } = metaFile.parse(readJson('meta.json'));
  return {
    items,
    records,
    tiles: frontTiles(tileItems, runAt),
    summaries,
    uses: codeUses(records),
    installs: skillInstalls(items),
    tags: [...new Set(items.flatMap((row) => row.tags))].toSorted(),
  };
}

const { items, records, tiles, summaries, uses, installs, tags } = validatedData();
// Beside data/v1, which the build publishes with them: the related items and plugin of each item, which its page reads.
writeItemLinks(join(import.meta.dirname, 'data'), items, records);
const pages = [
  '/',
  '/method/',
  '/for-agents/',
  '/check/',
  ...Object.values(kindPaths).map((path) => `/${path}/`),
  ...items.map((item) => `/${kindPaths[item.kind]}/${item.id}/`),
].map((path) => ({ path, prerender: { enabled: true } }));

// Anonymous requests from shared runner addresses hit GitHub's rate limit; the test builds run without a token and show no counts.
const token = process.env['GITHUB_TOKEN'];
const facts = token === undefined ? {} : await repoFacts('CedarLoom/directory', token, fetch);

export default defineConfig({
  // GitHub Pages serves the site under /directory/.
  base: process.env['BASE_URL'] ?? '/',
  define: {
    'import.meta.env.REPO_FACTS': JSON.stringify(facts),
    'import.meta.env.FLAG_SUMMARIES': JSON.stringify(summaries),
    'import.meta.env.CODE_USES': JSON.stringify(uses),
    'import.meta.env.SKILL_INSTALLS': JSON.stringify(installs),
    'import.meta.env.FRONT_TILES': JSON.stringify(tiles),
    'import.meta.env.TAG_NAMES': JSON.stringify(tags),
  },
  // scripts/weight.ts reads the chunk graph from the client manifest.
  environments: { client: { build: { manifest: true } } },
  // The prerender fetches pages from the preview server; `localhost` can resolve to an address it does not listen on.
  preview: { host: '127.0.0.1' },
  plugins: [
    tanstackStart({
      // The shell needs a path of its own: the prerender skips a second page at `/`.
      spa: { enabled: true, maskPath: '/_shell/', prerender: { outputPath: '/404', crawlLinks: false } },
      prerender: { enabled: true, crawlLinks: false, autoStaticPathsDiscovery: false, failOnError: true },
      pages,
      router: { addExtensions: true },
    }),
    {
      // One badge per scored item of this index, so an item that left it has none in the build; no rubric scores an extension.
      name: 'score-badges',
      applyToEnvironment: (environment) => environment.name === 'client',
      generateBundle() {
        for (const record of records.filter((one) => one.kind !== 'extension'))
          this.emitFile({ type: 'asset', fileName: badgePath(record.kind, record.id), source: scoreBadge(record) });
      },
    },
    viteReact(),
    lingui({ configPath: join(import.meta.dirname, 'lingui.config.ts'), failOnMissing: true, macroTransform: true }),
  ],
});
