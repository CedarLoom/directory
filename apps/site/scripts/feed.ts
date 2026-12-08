import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { historyFile, indexFile, metaFile } from '@directory/contracts';
import type { HistoryFile, IndexFile, Row } from '../src/data-types.ts';
import { isListedRow, kindPaths } from '../src/vocabulary.ts';

interface FeedInput {
  rows: readonly Row[];
  /** The score history of each row that has one, keyed by `<kind>/<id>`. */
  histories: ReadonlyMap<string, HistoryFile>;
  runAt: string;
  license: string;
  /** The site's address with a trailing slash. */
  site: string;
}

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

function xml(text: string): string {
  return text.replaceAll(/[&<>"']/g, (char) => escapes[char] ?? char);
}

/**
 * An Atom feed with one entry per item added to the index or whose score total changed in the run. A history gains an
 * entry only for a new total or rubric, dated by the run, so the run's changes are the entries of its date.
 */
export function atomFeed({ rows, histories, runAt, license, site }: FeedInput): string {
  const runDate = runAt.slice(0, 10);
  const year = runDate.slice(0, 4);
  const licenseUrl = `${site}data/v1/LICENSE`;
  const entries = rows.flatMap(({ kind, id, name }) => {
    const history = histories.get(`${kind}/${id}`)?.entries ?? [];
    const last = history.at(-1);
    if (last?.date !== runDate) return [];
    const before = history.at(-2);
    if (before?.total === last.total) return [];
    const change = before === undefined ? 'added' : `score ${before.total} to ${last.total}`;
    const page = `${site}${kindPaths[kind]}/${id}/`;
    return [
      [
        '<entry>',
        `<id>tag:cedarloom.github.io,${runDate}:directory/${kind}/${id}</id>`,
        `<title>${xml(`${name} (${kind}): ${change}`)}</title>`,
        `<updated>${runAt}</updated>`,
        `<link rel="alternate" type="text/html" href="${xml(page)}"/>`,
        `<category term="${kind}"/>`,
        `<content type="text">${xml(`Score ${last.total} by rubric ${last.rubric} for the ${kind} ${name}.`)}</content>`,
        '</entry>',
      ].join(''),
    ];
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `<id>tag:cedarloom.github.io,${year}:directory/feed</id>`,
    '<title>CedarLoom Directory: new and changed items</title>',
    `<updated>${runAt}</updated>`,
    '<author><name>CedarLoom Directory</name></author>',
    `<link rel="self" type="application/atom+xml" href="${xml(`${site}feed.xml`)}"/>`,
    `<link rel="alternate" type="text/html" href="${xml(site)}"/>`,
    `<link rel="license" href="${xml(licenseUrl)}"/>`,
    `<rights>${xml(`The data is released under the ${license} license: ${licenseUrl}`)}</rights>`,
    ...entries,
    '</feed>',
    '',
  ].join('\n');
}

if (import.meta.main) {
  const data = join(import.meta.dirname, '../data/v1');
  const read = (path: string): unknown => JSON.parse(readFileSync(join(data, path), 'utf8'));
  const raw: readonly IndexFile['items'][number][] = indexFile.parse(read('index.json')).items;
  const rows = raw.filter(isListedRow);
  const histories = new Map<string, HistoryFile>();
  for (const { kind, id } of rows) {
    const path = `history/${kind}/${id}.json`;
    if (existsSync(join(data, path))) histories.set(`${kind}/${id}`, historyFile.parse(read(path)));
  }
  const { runAt, license } = metaFile.parse(read('meta.json'));
  // GitHub Pages serves the site at this origin, under BASE_URL.
  const site = new URL(process.env['BASE_URL'] ?? '/', 'https://cedarloom.github.io').href;
  const feed = atomFeed({ rows, histories, runAt, license, site });
  writeFileSync(join(import.meta.dirname, '../dist/client/feed.xml'), feed);
  console.log(`Atom feed written with ${feed.split('<entry>').length - 1} entries`);
}
