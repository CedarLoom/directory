import { isDeepStrictEqual } from 'node:util';
import {
  type AuditRunFile,
  historyFile,
  indexFile,
  listedOfficially,
  type PopularityFile,
  popularityFile,
  recordKind,
} from '@directory/contracts';
import { currentRubric, nextHistory, type Score, safetyFlags } from '@directory/scoring';
import { z } from 'zod';
import { byCodeUnits } from './code-unit-order.ts';
import { starsGained30d, withSnapshot } from './popularity-file.ts';
import type { ItemRecord } from './records.ts';
import type { RepositoryFacts } from './repository-facts.ts';
import type { SkillsShMetrics } from './skills-sh.ts';

/** Published data files by path relative to the data folder; every file is written by the collector itself. */
export type DataFiles = ReadonlyMap<string, string>;

export function jsonFile(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** The previous text when only `changedAt` would differ, so a run without upstream changes rewrites no record. */
function recordText(record: ItemRecord, previous: string | undefined): string {
  if (previous !== undefined) {
    const before = z.looseObject({ changedAt: z.string() }).parse(JSON.parse(previous));
    if (isDeepStrictEqual(before, { ...record.value, changedAt: before.changedAt })) return previous;
  }
  return jsonFile(record.value);
}

/** The previous text while the history gains no entry, else the history with the record's score added. */
function historyText(
  { kind, id }: ItemRecord,
  score: Pick<Score, 'rubric' | 'total'>,
  previous: string | undefined,
  runDate: string,
): string {
  const entries = previous === undefined ? [] : historyFile.parse(JSON.parse(previous)).entries;
  const next = nextHistory(entries, score, runDate);
  if (previous !== undefined && next === entries) return previous;
  return jsonFile(historyFile.parse({ schemaVersion: 2, id, kind, entries: next }));
}

interface Popularity {
  stars: number;
  gained?: number;
}

function popularityFiles(
  repositories: ReadonlySet<string>,
  facts: ReadonlyMap<string, RepositoryFacts>,
  previous: DataFiles,
  runDate: string,
) {
  const files = new Map<string, string>();
  const popularity = new Map<string, Popularity>();
  for (const repository of repositories) {
    const stars = facts.get(repository)?.stars;
    if (stars === undefined) continue;
    const path = `popularity/${repository}.json`;
    const text = previous.get(path);
    const before: PopularityFile | undefined = text === undefined ? undefined : popularityFile.parse(JSON.parse(text));
    const after = withSnapshot(before, repository, stars, runDate);
    files.set(path, after === before && text !== undefined ? text : jsonFile(after));
    const gained = starsGained30d(after, stars, runDate);
    popularity.set(repository, { stars, ...(gained === undefined ? {} : { gained }) });
  }
  return { files, popularity };
}

function popularityFields(
  kind: ItemRecord['kind'],
  popularity: Popularity | undefined,
  skillsSh: SkillsShMetrics | undefined,
) {
  return {
    ...(popularity === undefined ? {} : { stars: popularity.stars }),
    ...(popularity?.gained === undefined ? {} : { starsGained30d: popularity.gained }),
    ...(kind === 'skill' && skillsSh !== undefined ? skillsSh : {}),
  };
}

function indexRow(
  { kind, value, owner, location }: ItemRecord,
  popularity: Popularity | undefined,
  skillsSh: SkillsShMetrics | undefined,
) {
  return {
    id: value.id,
    kind: value.kind,
    name: value.name,
    owner,
    repo: location.repo,
    ...scoreFields(value),
    ...popularityFields(kind, popularity, skillsSh),
    licenseClass: value.license.withheld === true ? 'withheld' : value.license.class,
    fit: value.cedarloomFit.label,
    ...('reason' in value.cedarloomFit && value.cedarloomFit.reason !== undefined
      ? { fitReason: value.cedarloomFit.reason }
      : {}),
    listedOfficial: listedOfficially(value.listedIn),
    ...(value.fromMakers === undefined ? {} : { fromMakers: value.fromMakers }),
    ...(value.maintenance === undefined ? {} : { pushedAt: value.maintenance.pushedAt }),
    archived: value.maintenance?.archived ?? false,
    tags: value.tags,
    ...(value.summary === undefined ? {} : { summary: value.summary.text }),
    ...facetFields(value),
  };
}

/** The score total of a record and the count of its safety flags; no rubric scores an extension or weighs its flags. */
function scoreFields(value: ItemRecord['value']) {
  if (value.kind === 'extension') return { flagCount: 0 };
  return {
    ...(value.score === undefined ? {} : { score: value.score.total }),
    // A flag that costs no points is an information label, not counted here.
    flagCount: safetyFlags(value.flags, currentRubric(value.kind)).length,
  };
}

/** The agents and the category of a record, which its row carries for the list's filters. */
function facetFields(value: ItemRecord['value']) {
  return {
    ...('agents' in value ? { agents: value.agents } : {}),
    ...(value.category === undefined ? {} : { category: value.category }),
  };
}

type IndexRow = z.infer<typeof indexFile>['items'][number];

/** `kinds/<kind>.json` of every kind and `tags/<tag>.json` of every tag in use, each with the rows of the index it names. */
export function indexSlices({ schemaVersion, items }: z.infer<typeof indexFile>): Map<string, string> {
  const rows: readonly IndexRow[] = items;
  const slice = (keep: (row: IndexRow) => boolean) => jsonFile({ schemaVersion, items: rows.filter(keep) });
  const tags = new Set(rows.flatMap((row) => row.tags));
  return new Map([
    ...recordKind.options.map((one) => [`kinds/${one}.json`, slice((row) => row.kind === one)] as const),
    ...[...tags].map((one) => [`tags/${one}.json`, slice((row) => row.tags.includes(one))] as const),
  ]);
}

export interface DataFileOptions {
  previous: DataFiles;
  runDate: string;
  metrics?: ReadonlyMap<string, SkillsShMetrics>;
  auditRun?: AuditRunFile | undefined;
}

/** The record and history files, the popularity file of each repository the records point to, the latest audit pass, index.json and its slices. */
export function dataFiles(
  records: readonly ItemRecord[],
  facts: ReadonlyMap<string, RepositoryFacts>,
  { previous, runDate, metrics, auditRun }: DataFileOptions,
): Map<string, string> {
  const sorted = records.toSorted(
    (first, second) => byCodeUnits(first.kind, second.kind) || byCodeUnits(first.id, second.id),
  );
  const files = new Map<string, string>();
  for (const record of sorted) {
    const path = `records/${record.kind}/${record.id}.json`;
    files.set(path, recordText(record, previous.get(path)));
    const history = `history/${record.kind}/${record.id}.json`;
    // An unscored item has no history to add to.
    const score = record.value.kind === 'extension' ? undefined : record.value.score;
    if (score !== undefined) files.set(history, historyText(record, score, previous.get(history), runDate));
  }
  const repositories = new Set(sorted.map((record) => record.repository));
  const { files: popularity, popularity: counts } = popularityFiles(repositories, facts, previous, runDate);
  const index = indexFile.parse({
    schemaVersion: 7,
    items: sorted.map((record) =>
      indexRow(record, counts.get(record.repository), record.kind === 'skill' ? metrics?.get(record.id) : undefined),
    ),
  });
  return new Map([
    ...files,
    ...popularity,
    ...indexSlices(index),
    ...(auditRun === undefined ? [] : ([['audit-run.json', jsonFile(auditRun)]] as const)),
    ['index.json', jsonFile(index)],
  ]);
}
