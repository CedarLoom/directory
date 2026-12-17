import type { CodeUse, Maintenance, Row } from './data-types.ts';
import type { ListFilters, SkillBoard } from './list-search.ts';
import * as vocabulary from './vocabulary.ts';

const activeDays = 90;
const day = 86_400_000;

/** The maintenance state of a row at the run date: a push in the last 90 days is active. */
export function maintenanceOf(row: Row, runAt: string): Maintenance {
  if (row.archived) return 'archived';
  if (row.pushedAt === undefined) return 'unknown';
  return Date.parse(runAt) - Date.parse(row.pushedAt) <= activeDays * day ? 'active' : 'inactive';
}

// Each row's search texts in lower case, made once per row object: a keystroke filters every row many times.
const searchTexts = new WeakMap<Row, readonly string[]>();

function textsOf(row: Row): readonly string[] {
  const known = searchTexts.get(row);
  if (known !== undefined) return known;
  const repository = [row.owner, row.repo].filter((part) => part !== undefined).join('/');
  const texts = [row.name, repository, ...row.tags, row.summary ?? ''].map((text) => text.toLowerCase());
  searchTexts.set(row, texts);
  return texts;
}

/** Each word of the query is in the name, the repository, a tag or the summary; an empty query matches. */
function matchesText(row: Row, query: string): boolean {
  const texts = textsOf(row);
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '');
  return words.every((word) => texts.some((text) => text.includes(word)));
}

function within(value: number | undefined, min: number | undefined, max: number | undefined): boolean {
  if (min === undefined && max === undefined) return true;
  // A row without the value fails any bound on it.
  if (value === undefined) return false;
  return (min === undefined || value >= min) && (max === undefined || value <= max);
}

function oneOf<T>(selected: readonly T[], value: T): boolean {
  return selected.length === 0 || selected.includes(value);
}

function matchesBoard(row: Row, board: SkillBoard): boolean {
  if (row.kind !== 'skill' || board === 'all') return true;
  if (board === 'all-time') return row.installs !== undefined;
  if (board === 'trending') return row.installs24h !== undefined;
  return row.hotRank !== undefined;
}

/** The rows that pass every filter; an empty choice or an absent bound does not filter. */
export function filterRows(
  rows: readonly Row[],
  filters: ListFilters,
  runAt: string,
  codeUses: Readonly<Record<string, CodeUse>>,
): Row[] {
  const tests: ((row: Row) => boolean)[] = [
    (row) => matchesBoard(row, filters.board),
    (row) => matchesText(row, filters.q),
    (row) => filters.tag === '' || row.tags.includes(filters.tag),
    // A row without a category fails any choice.
    (row) => filters.category.length === 0 || (row.category !== undefined && filters.category.includes(row.category)),
    // A row without agents, from an index before schemaVersion 4, fails any choice.
    (row) => filters.agent.length === 0 || filters.agent.some((agent) => row.agents?.includes(agent) === true),
    (row) => oneOf(filters.license, row.licenseClass),
    (row) => oneOf(filters.maintenance, maintenanceOf(row, runAt)),
    // A row without a code use fails any choice.
    (row) => filters.code.length === 0 || filters.code.some((use) => codeUses[`${row.kind}/${row.id}`] === use),
    (row) => within(row.score, filters.scoreMin, filters.scoreMax),
    (row) => within(row.stars, filters.starsMin, filters.starsMax),
    // A gain that is not measured fails a minimum gain.
    (row) => within(row.starsGained30d, filters.gainMin, undefined),
    (row) => !filters.noFlags || row.flagCount === 0,
    (row) => !filters.official || row.listedOfficial,
    (row) => !filters.makers || row.fromMakers === true,
  ];
  return rows.filter((row) => tests.every((test) => test(row)));
}

/** The filters of the panel that choose among options, with the options each offers. */
const choices = {
  category: vocabulary.categories,
  agent: vocabulary.codingAgents,
  license: vocabulary.licenseClasses,
  maintenance: vocabulary.maintenanceStates,
  code: vocabulary.codeUses,
} as const;

type ChoiceKey = keyof typeof choices;

/** For each option of each choice, the rows that pass every other filter as set with only that option chosen in it. */
export type ChoiceCounts = Record<ChoiceKey, ReadonlyMap<string, number>>;

export function choiceCounts(
  rows: readonly Row[],
  filters: ListFilters,
  runAt: string,
  codeUses: Readonly<Record<string, CodeUse>>,
): ChoiceCounts {
  // A keystroke counts about 25 options: the text matches are shared by all of them.
  const matched = filters.q === '' ? rows : rows.filter((row) => matchesText(row, filters.q));
  const count = (key: ChoiceKey) => {
    const options: readonly string[] = choices[key];
    return new Map(
      options.map((option) => [
        option,
        filterRows(matched, { ...filters, q: '', [key]: [option] }, runAt, codeUses).length,
      ]),
    );
  };
  return {
    category: count('category'),
    agent: count('agent'),
    license: count('license'),
    maintenance: count('maintenance'),
    code: count('code'),
  };
}
