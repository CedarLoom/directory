import { isDeepStrictEqual } from 'node:util';
import { dataFileContract, indexFile, isIndexSlice, kind, recordKind, semver } from '@directory/contracts';
import { lockedRubrics } from '@directory/scoring';
import { z } from 'zod';
import { type DataFiles, indexSlices } from './data-files.ts';
import { issueSummary } from './issue-summary.ts';
import { jsonText } from './json-text.ts';
import type { RunReport } from './run-report.ts';

/** What `validate` checks: the files a run produced against the published ones and the released rubrics. */
export interface RunFiles {
  /** The data files the run produced, by path relative to the data folder. */
  candidate: DataFiles;
  /** The records built per kind, as the run report counts them. */
  reportedItems: RunReport['items'];
  /** `index.json` of the last published run; undefined before the first. */
  publishedIndex: string | undefined;
  /** Kinds whose vanished items are accepted, for an intended removal. */
  allowRemovals: ReadonlySet<string>;
  /** The rubric files by path under `rubrics/`, without `lock.json`. */
  rubrics: Readonly<Record<string, unknown>>;
  /** The parsed `rubrics/lock.json`. */
  lock: unknown;
}

// Bytes per file: a record or popularity file is a few kilobytes, a score history grows with each score change, and the index of up to ~2,200 items and its slices up to a couple of megabytes.
const fileCap = 64 * 1024;
const historyCap = 1024 * 1024;
const indexCap = 4 * 1024 * 1024;
// More vanished items than this share of the published ones of a kind points to a broken source, not to upstream removals.
const vanishedShare = 0.2;
// Vanished items a kind may always lose, so that ordinary churn of a small kind passes the share.
const vanishedFloor = 2;
// Files that only publish writes, from the run and the published data.
const publishedOnly = new Set(['meta.json', 'departures.json', 'LICENSE']);

const scoredRecord = z.looseObject({
  score: z.looseObject({ rubric: z.looseObject({ kind, version: semver }) }).optional(),
});

// Only kind and id: a published index written under an older contract still names its items.
const indexRows = z.looseObject({ items: z.array(z.looseObject({ kind: z.string(), id: z.string() })) });
// Every record, history and popularity file names its own id, and records and histories their kind.
const fileIdentity = z.looseObject({ kind: z.string().optional(), id: z.string() });

interface IndexRow {
  kind: string;
  id: string;
}

const itemKey = (item: IndexRow) => `${item.kind}/${item.id}`;

/** The path a record, history or popularity file belongs at by its own kind and id. */
function ownPath(path: string, data: unknown): string {
  const { kind: fileKind, id } = fileIdentity.parse(data);
  const folder = path.slice(0, path.indexOf('/'));
  return fileKind === undefined ? `${folder}/${id}.json` : `${folder}/${fileKind}/${id}.json`;
}

function rubricRefusal(path: string, record: unknown, released: ReadonlySet<string>): string | undefined {
  const rubric = scoredRecord.parse(record).score?.rubric;
  return rubric === undefined || released.has(`${rubric.kind}/${rubric.version}.json`)
    ? undefined
    : `${path}: scored with rubric ${rubric.kind} ${rubric.version}, which is not released`;
}

const isListing = (path: string) => path === 'index.json' || isIndexSlice(path);

function sizeCap(path: string): number {
  if (isListing(path)) return indexCap;
  return path.startsWith('history/') ? historyCap : fileCap;
}

/** The reason to refuse one file of the run, or undefined when it holds. */
function fileRefusal(path: string, text: string, released: ReadonlySet<string> | undefined): string | undefined {
  const bytes = Buffer.byteLength(text);
  const cap = sizeCap(path);
  if (bytes > cap) return `${path}: ${bytes} bytes, over the cap of ${cap}`;
  if (publishedOnly.has(path)) return `${path}: written by publish, never by a run`;
  const contract = dataFileContract(path);
  if (contract === undefined) return `${path}: not a file of the data layout`;
  const parsed = jsonText.pipe(contract).safeParse(text);
  if (!parsed.success) return `${path}: ${issueSummary(parsed.error, 'value')}`;
  if (isListing(path) || path === 'audit-run.json') return undefined;
  const own = ownPath(path, parsed.data);
  if (own !== path) return `${path}: its kind and id belong at ${own}`;
  return released !== undefined && path.startsWith('records/') ? rubricRefusal(path, parsed.data, released) : undefined;
}

/** Index rows whose record file the run did not produce: their pages would have nothing to show. */
function listingRefusals(items: readonly IndexRow[], candidate: DataFiles): string[] {
  return items
    .filter((item) => !candidate.has(`records/${itemKey(item)}.json`))
    .map((item) => `index.json: ${itemKey(item)} has no record`);
}

/** Slices that the run lacks or whose rows differ from those of the index they name. */
function sliceRefusals(index: z.infer<typeof indexFile>, candidate: DataFiles): string[] {
  const expected = indexSlices(index);
  const paths = new Set([...expected.keys(), ...[...candidate.keys()].filter(isIndexSlice)]);
  return [...paths].flatMap((path) => {
    const text = candidate.get(path);
    if (text === undefined) return [`${path}: missing`];
    const rows = expected.get(path);
    const parsed = jsonText.safeParse(text);
    // Compared as values, as a formatter may have rewritten the text.
    return rows !== undefined && parsed.success && isDeepStrictEqual(parsed.data, JSON.parse(rows))
      ? []
      : [`${path}: differs from the rows of index.json it names`];
  });
}

/** Index counts per kind that differ from the run report's: the report and the files come from different runs. */
function reportRefusals(items: readonly IndexRow[], reported: RunReport['items']): string[] {
  return recordKind.options.flatMap((itemKind) => {
    const listed = items.filter((item) => item.kind === itemKind).length;
    return listed === reported[itemKind]
      ? []
      : [`index.json: ${listed} ${itemKind} items, the run report counts ${reported[itemKind]}`];
  });
}

/** Each kind that lost every published item, or more than the vanished share and the vanished floor of them, which a source that changed its format can empty, with its line. */
function vanishedKinds(
  items: readonly IndexRow[],
  publishedIndex: string | undefined,
): { kind: string; line: string }[] {
  if (publishedIndex === undefined) return [];
  const after = new Set(items.map(itemKey));
  const published = new Set(indexRows.parse(JSON.parse(publishedIndex)).items.map(itemKey));
  const byKind = Map.groupBy(published, (key) => key.slice(0, key.indexOf('/')));
  return [...byKind].flatMap(([itemKind, keys]) => {
    const vanished = keys.filter((key) => !after.has(key)).length;
    // An emptied kind is refused however small, as the floor would let a source that broke empty a kind of 1 or 2.
    if (vanished === keys.length) {
      return [{ kind: itemKind, line: `index.json: all ${vanished} published ${itemKind} items vanished` }];
    }
    return vanished > vanishedFloor && vanished > keys.length * vanishedShare
      ? [
          {
            kind: itemKind,
            line: `index.json: ${vanished} of ${keys.length} published ${itemKind} items vanished, more than ${vanishedShare * 100} percent and more than ${vanishedFloor}`,
          },
        ]
      : [];
  });
}

/** What `validate` found: the reasons to refuse the run and the vanished items it accepts for the allowed kinds. */
export interface RunCheck {
  /** Every file that breaks its contract, size cap or path, an index row without its record, a slice that is missing or differs from the index, index counts that differ from the run report, too many vanished items of a kind whose removals are not allowed, or rubric files that differ from their lock; empty when the run holds. */
  refused: string[];
  /** Too many vanished items of a kind whose removals are allowed. */
  accepted: string[];
}

/** Checks the files of a run against their contracts, the run report, the published index and the rubric lock. */
export function checkRun(files: RunFiles): RunCheck {
  const refusals: string[] = [];
  let released: Set<string> | undefined;
  try {
    released = new Set(
      lockedRubrics(files.rubrics, files.lock).map((rubric) => `${rubric.kind}/${rubric.version}.json`),
    );
  } catch (error) {
    // lockedRubrics throws a plain Error for a rubric file that breaks the lock; anything else is a fault.
    if (!(error instanceof Error) || error.constructor !== Error) throw error;
    refusals.push(error.message);
  }
  for (const [path, text] of files.candidate) {
    const refusal = fileRefusal(path, text, released);
    if (refusal !== undefined) refusals.push(refusal);
  }
  const indexText = files.candidate.get('index.json');
  if (indexText === undefined) return { refused: [...refusals, 'index.json: missing'], accepted: [] };
  // A candidate index against its contract has its refusal above; the checks that read it need a valid one.
  const index = jsonText.pipe(indexFile).safeParse(indexText);
  if (!index.success) return { refused: refusals, accepted: [] };
  const vanished = vanishedKinds(index.data.items, files.publishedIndex);
  return {
    refused: [
      ...refusals,
      ...listingRefusals(index.data.items, files.candidate),
      ...sliceRefusals(index.data, files.candidate),
      ...reportRefusals(index.data.items, files.reportedItems),
      ...vanished.filter((loss) => !files.allowRemovals.has(loss.kind)).map(({ line }) => line),
    ],
    accepted: vanished.filter((loss) => files.allowRemovals.has(loss.kind)).map(({ line }) => line),
  };
}
