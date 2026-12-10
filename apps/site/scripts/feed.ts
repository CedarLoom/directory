import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { historyFile, indexFile, metaFile } from '@directory/contracts';
import type { HistoryFile, IndexFile, Row } from '../src/data-types.ts';
import { isListedRow, kindPaths } from '../src/vocabulary.ts';

interface FeedInput {
  rows: readonly Row[];
  /** The rows of the previous published run's index, or none before the first published run. */
  previous: readonly Row[];
  /** The score history of each row that has one, keyed by `<kind>/<id>`. */
  histories: ReadonlyMap<string, HistoryFile>;
  runAt: string;
  license: string;
  /** The site's address with a trailing slash. */
  site: string;
}

/**
 * An Atom feed with one entry per scored item added to the index or whose score total changed since the previous
 * published run, with the total and rubric of its score history's last entry. Item names and ids hold no character that
 * XML escapes, as their contracts allow only letters, digits and `._/-`.
 */
export function atomFeed({ rows, previous, histories, runAt, license, site }: FeedInput): string {
  const runDate = runAt.slice(0, 10);
  const licenseUrl = `${site}data/v1/LICENSE`;
  const before = new Map(previous.map((row) => [`${row.kind}/${row.id}`, row]));
  const entries = rows.flatMap(({ kind, id, name }) => {
    const last = histories.get(`${kind}/${id}`)?.entries.at(-1);
    if (last === undefined) return [];
    const row = before.get(`${kind}/${id}`);
    // A history holds totals rounded the same way.
    const total = row?.score === undefined ? undefined : Math.round(row.score);
    if (row !== undefined && total === last.total) return [];
    const change = row === undefined ? 'added' : `score ${total ?? 'none'} to ${last.total}`;
    const page = `${site}${kindPaths[kind]}/${id}/`;
    return [
      [
        '<entry>',
        `<id>tag:cedarloom.github.io,${runDate}:directory/${kind}/${id}</id>`,
        `<title>${name} (${kind}): ${change}</title>`,
        `<updated>${runAt}</updated>`,
        `<link rel="alternate" type="text/html" href="${page}"/>`,
        `<category term="${kind}"/>`,
        `<content type="text">Score ${last.total} by rubric ${last.rubric} for the ${kind} ${name}.</content>`,
        '</entry>',
      ].join(''),
    ];
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '<id>tag:cedarloom.github.io,2026:directory/feed</id>',
    '<title>CedarLoom Directory: new and changed items</title>',
    `<updated>${runAt}</updated>`,
    '<author><name>CedarLoom Directory</name></author>',
    `<link rel="self" type="application/atom+xml" href="${site}feed.xml"/>`,
    `<link rel="alternate" type="text/html" href="${site}"/>`,
    `<link rel="license" href="${licenseUrl}"/>`,
    `<rights>The data is released under the ${license} license: ${licenseUrl}</rights>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}

function listedRows(text: string): Row[] {
  const items: readonly IndexFile['items'][number][] = indexFile.parse(JSON.parse(text)).items;
  return items.filter(isListedRow);
}

if (import.meta.main) {
  const data = join(import.meta.dirname, '../data/v1');
  const read = (path: string): unknown => JSON.parse(readFileSync(join(data, path), 'utf8'));
  const rows = listedRows(readFileSync(join(data, 'index.json'), 'utf8'));
  // The build command of the Pages workflow sets PREVIOUS_INDEX to the previous published run's index.json on a deploy.
  const previousIndex = process.env['PREVIOUS_INDEX'] ?? '';
  const previous = previousIndex === '' ? [] : listedRows(readFileSync(previousIndex, 'utf8'));
  const histories = new Map<string, HistoryFile>();
  for (const { kind, id } of rows) {
    const path = `history/${kind}/${id}.json`;
    if (existsSync(join(data, path))) histories.set(`${kind}/${id}`, historyFile.parse(read(path)));
  }
  const { runAt, license } = metaFile.parse(read('meta.json'));
  // GitHub Pages serves the site at this origin, under BASE_URL.
  const site = new URL(process.env['BASE_URL'] ?? '/', 'https://cedarloom.github.io').href;
  const feed = atomFeed({ rows, previous, histories, runAt, license, site });
  writeFileSync(join(import.meta.dirname, '../dist/client/feed.xml'), feed);
  console.log(`Atom feed written with ${feed.split('<entry>').length - 1} entries`);
}
